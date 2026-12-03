import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../config';
import { checkPassword, hashPassword, signToken } from '../lib/auth';
import { badRequest, conflict, unauthorized } from '../lib/errors';
import { membershipsFor } from '../lib/memberships';
import { requireAuth } from '../middleware/auth';
import { Church, Invite, Membership, User, inviteIsUsable } from '../models';

const RegisterSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8, 'Use at least 8 characters').max(200),
    /** Start a new church… */
    churchName: z.string().trim().min(1).max(150).optional(),
    location: z.string().trim().max(200).optional(),
    timezone: z.string().trim().max(64).optional(),
    /** …or join one with an invite code. */
    inviteCode: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.churchName) !== Boolean(data.inviteCode), {
    message: 'Give either churchName (to start a new church) or inviteCode (to join one)',
    path: ['churchName'],
  });

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export function authRouter(config: Config): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const input = RegisterSchema.parse(req.body);
    if (await User.exists({ email: input.email })) {
      throw conflict('An account with that email already exists. Log in instead.');
    }

    const invite = input.inviteCode ? await Invite.findOne({ code: input.inviteCode }) : null;
    if (input.inviteCode && (!invite || !inviteIsUsable(invite))) {
      throw badRequest('This invite link has expired or is no longer valid. Ask your admin for a new one.');
    }

    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      lastLoginAt: new Date(),
    });

    if (invite) {
      await Membership.create({ userId: user._id, churchId: invite.churchId, inviteId: invite._id, roles: invite.roles });
      await Invite.updateOne({ _id: invite._id }, { $inc: { uses: 1 } });
    } else {
      const church = await Church.create({
        name: input.churchName,
        location: input.location,
        ...(input.timezone ? { timezone: input.timezone } : {}),
      });
      await Membership.create({ userId: user._id, churchId: church._id, roles: ['admin'] });
    }

    res.status(201).json({
      token: signToken(config, user.id),
      user: user.toJSON(),
      memberships: await membershipsFor(user._id),
    });
  });

  router.post('/login', async (req, res) => {
    const input = LoginSchema.parse(req.body);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!user || !(await checkPassword(input.password, user.passwordHash))) {
      throw unauthorized('Email or password is incorrect');
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json({
      token: signToken(config, user.id),
      user: user.toJSON(),
      memberships: await membershipsFor(user._id),
    });
  });

  router.get('/me', requireAuth(config), async (req, res) => {
    const user = await User.findById(req.auth!.userId);
    if (!user) throw unauthorized();
    const now = Date.now();
    if (!user.lastLoginAt || now - user.lastLoginAt.getTime() > 10 * 60 * 1000) {
      user.lastLoginAt = new Date(now);
      await user.save();
    }
    res.json({ user: user.toJSON(), memberships: await membershipsFor(user._id) });
  });

  return router;
}
