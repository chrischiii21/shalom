import type { Role } from '@setflow/shared';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import express, { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type { Config } from '../config';
import { badRequest, conflict, notFound } from '../lib/errors';
import { countAdmins } from '../lib/memberships';
import { hexColorSchema, rolesSchema, urlOrEmptySchema } from '../lib/validation';
import { requireRole } from '../middleware/auth';
import { Church, Invite, Membership, User } from '../models';

const UpdateChurchSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    location: z.string().trim().max(200),
    timezone: z.string().trim().min(1).max(64),
    logoSquareUrl: urlOrEmptySchema,
    logoWideUrl: urlOrEmptySchema,
    brandColor: hexColorSchema,
    ccliLicenseNumber: z.string().trim().max(32),
    slideTheme: z
      .object({
        backgroundType: z.enum(['color', 'image']),
        background: z.string().trim().min(1).max(2048),
        textColor: hexColorSchema,
        fontFamily: z.string().trim().min(1).max(64),
        fontSize: z.number().int().min(16).max(160),
        showCornerLogo: z.boolean(),
      })
      .partial(),
  })
  .partial()
  .strict();

const CreateInviteSchema = z.object({
  roles: rolesSchema,
  email: z.string().trim().toLowerCase().email().optional(),
  maxUses: z.number().int().min(0).max(500).default(0),
  expiresInDays: z.number().int().min(1).max(90).default(7),
});

const UpdateMemberSchema = z.object({ roles: rolesSchema });

/** Routes under /api/churches/:churchId (requireAuth + loadMembership run before this router). */
export function churchRouter(config: Config): Router {
  const router = Router({ mergeParams: true });

  router.get('/', async (req, res) => {
    const church = await Church.findById(req.membership!.churchId);
    if (!church) throw notFound('Church not found');
    res.json({ church: church.toJSON(), roles: req.membership!.roles });
  });

  router.patch('/', requireRole('admin'), async (req, res) => {
    const { slideTheme, ...fields } = UpdateChurchSchema.parse(req.body);
    const church = await Church.findById(req.membership!.churchId);
    if (!church) throw notFound('Church not found');
    church.set(fields);
    for (const [key, value] of Object.entries(slideTheme ?? {})) church.set(`slideTheme.${key}`, value);
    await church.save();
    res.json({ church: church.toJSON() });
  });

  const LOGO_EXT: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
  };
  const LOGO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);

  router.post('/logo', requireRole('admin'), express.raw({ type: () => true, limit: '5mb' }), async (req, res) => {
    const kind = req.query.kind === 'wide' ? 'wide' : 'square';
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const mime = (req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
    const rawExt = extname(name).toLowerCase();
    const ext = LOGO_EXTS.has(rawExt) ? rawExt : LOGO_EXT[mime];
    if (!ext) throw badRequest('Upload a PNG, JPG, WebP, or SVG logo');
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw badRequest('The logo file is empty');

    const church = await Church.findById(req.membership!.churchId);
    if (!church) throw notFound('Church not found');

    const folder = randomBytes(12).toString('hex');
    const dir = resolve(config.UPLOAD_DIR, folder);
    await mkdir(dir, { recursive: true });
    const file = `logo-${kind}${ext}`;
    await writeFile(join(dir, file), req.body);

    const url = `/uploads/${folder}/${file}`;
    church.set(kind === 'wide' ? 'logoWideUrl' : 'logoSquareUrl', url);
    await church.save();
    res.json({ church: church.toJSON() });
  });

  // Members

  router.get('/members', async (req, res) => {
    const memberships = await Membership.find({ churchId: req.membership!.churchId });
    const users = await User.find({ _id: { $in: memberships.map((m) => m.userId) } });
    const byId = new Map(users.map((user) => [user.id as string, user]));
    const members = memberships.flatMap((membership) => {
      const user = byId.get(String(membership.userId));
      return user
        ? [
            {
              user: { id: user.id, name: user.name, email: user.email, lastLoginAt: user.lastLoginAt ?? null },
              roles: membership.roles,
              joinedAt: membership.createdAt,
              viaInvite: Boolean(membership.inviteId),
            },
          ]
        : [];
    });
    members.sort((a, b) => a.user.name.localeCompare(b.user.name));
    res.json({ members });
  });

  router.patch('/members/:userId', requireRole('admin'), async (req, res) => {
    const { roles } = UpdateMemberSchema.parse(req.body);
    const churchId = req.membership!.churchId;
    const membership = await findMembership(churchId, req.params.userId);
    const losingAdmin = (membership.roles as Role[]).includes('admin') && !roles.includes('admin');
    if (losingAdmin && (await countAdmins(churchId)) <= 1) {
      throw conflict('A church needs at least one admin. Make someone else an admin first.');
    }
    membership.roles = roles;
    await membership.save();
    res.json({ member: { userId: String(membership.userId), roles: membership.roles } });
  });

  router.delete('/members/:userId', requireRole('admin'), async (req, res) => {
    const churchId = req.membership!.churchId;
    const membership = await findMembership(churchId, req.params.userId);
    if ((membership.roles as Role[]).includes('admin') && (await countAdmins(churchId)) <= 1) {
      throw conflict('A church needs at least one admin. Make someone else an admin first.');
    }
    await membership.deleteOne();
    res.status(204).end();
  });

  // Invites

  const inviteUrl = (roles: readonly string[], code: string) => {
    const pastorOnly = roles.includes('pastor') && !roles.some((r) => r === 'admin' || r === 'leader' || r === 'musician');
    const base = (pastorOnly ? config.PASTOR_APP_URL : config.APP_URL).replace(/\/$/, '');
    return `${base}/join/${code}`;
  };

  router.post('/invites', requireRole('admin'), async (req, res) => {
    const input = CreateInviteSchema.parse(req.body);
    const invite = await Invite.create({
      code: randomBytes(9).toString('base64url'),
      churchId: req.membership!.churchId,
      roles: input.roles,
      email: input.email,
      maxUses: input.maxUses,
      createdBy: req.membership!.userId,
      expiresAt: new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000),
    });
    res.status(201).json({ invite: invite.toJSON(), url: inviteUrl(input.roles, invite.code) });
  });

  router.get('/invites', requireRole('admin'), async (req, res) => {
    const invites = await Invite.find({
      churchId: req.membership!.churchId,
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });
    const inviteIds = invites.map((i) => i._id);
    const joinedMemberships = await Membership.find({ churchId: req.membership!.churchId, inviteId: { $in: inviteIds } });
    const joinedUsers = await User.find({ _id: { $in: joinedMemberships.map((m) => m.userId) } });
    const userById = new Map(joinedUsers.map((u) => [u.id as string, u]));
    const acceptedByInvite = new Map<string, { id: string; name: string; email: string; lastLoginAt: Date | null; joinedAt: Date }[]>();
    for (const m of joinedMemberships) {
      const u = userById.get(String(m.userId));
      if (!u || !m.inviteId) continue;
      const key = String(m.inviteId);
      const list = acceptedByInvite.get(key) ?? [];
      list.push({
        id: u.id as string,
        name: u.name,
        email: u.email,
        lastLoginAt: u.lastLoginAt ?? null,
        joinedAt: m.createdAt,
      });
      acceptedByInvite.set(key, list);
    }
    res.json({
      invites: invites.map((invite) => ({
        ...invite.toJSON(),
        url: inviteUrl(invite.roles, invite.code),
        acceptedBy: acceptedByInvite.get(invite.id as string) ?? [],
      })),
    });
  });

  router.delete('/invites/:inviteId', requireRole('admin'), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.inviteId)) throw notFound('Invite not found');
    const result = await Invite.updateOne(
      { _id: req.params.inviteId, churchId: req.membership!.churchId },
      { $set: { revokedAt: new Date() } },
    );
    if (result.matchedCount === 0) throw notFound('Invite not found');
    res.status(204).end();
  });

  return router;
}

async function findMembership(churchId: mongoose.Types.ObjectId, userId: unknown) {
  if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId)) throw notFound('Member not found');
  const membership = await Membership.findOne({ churchId, userId });
  if (!membership) throw notFound('Member not found');
  return membership;
}
