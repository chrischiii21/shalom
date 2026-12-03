import type { Role } from '@setflow/shared';
import { Router } from 'express';
import type { Config } from '../config';
import { badRequest, notFound } from '../lib/errors';
import { membershipsFor } from '../lib/memberships';
import { requireAuth } from '../middleware/auth';
import { Church, Invite, Membership, User, inviteIsUsable } from '../models';

/** Public invite endpoints: preview an invite, and accept it as a logged-in user. */
export function invitesRouter(config: Config): Router {
  const router = Router();

  // Shown on the join page before someone signs up, with the church's branding.
  router.get('/:code', async (req, res) => {
    const invite = await Invite.findOne({ code: req.params.code });
    if (!invite) throw notFound('Invite not found');
    const church = await Church.findById(invite.churchId);
    if (!church) throw notFound('Invite not found');
    res.json({
      church: { id: church.id, name: church.name, logoSquareUrl: church.logoSquareUrl, brandColor: church.brandColor },
      roles: invite.roles,
      expiresAt: invite.expiresAt,
      usable: inviteIsUsable(invite),
    });
  });

  // For someone who already has an account (e.g. a member of another church).
  router.post('/:code/accept', requireAuth(config), async (req, res) => {
    const invite = await Invite.findOne({ code: req.params.code });
    if (!invite || !inviteIsUsable(invite)) {
      throw badRequest('This invite link has expired or is no longer valid. Ask your admin for a new one.');
    }
    const userId = req.auth!.userId;
    const existing = await Membership.findOne({ userId, churchId: invite.churchId });
    if (existing) {
      existing.roles = [...new Set([...(existing.roles as Role[]), ...(invite.roles as Role[])])];
      if (!existing.inviteId) existing.inviteId = invite._id;
      await existing.save();
    } else {
      await Membership.create({ userId, churchId: invite.churchId, inviteId: invite._id, roles: invite.roles });
    }
    await User.updateOne({ _id: userId }, { $set: { lastLoginAt: new Date() } });
    await Invite.updateOne({ _id: invite._id }, { $inc: { uses: 1 } });
    res.json({ memberships: await membershipsFor(userId) });
  });

  return router;
}
