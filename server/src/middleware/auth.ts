import { hasAnyRole, type Role } from '@setflow/shared';
import type { RequestHandler } from 'express';
import mongoose from 'mongoose';
import type { Config } from '../config';
import { verifyToken } from '../lib/auth';
import { forbidden, notFound, unauthorized } from '../lib/errors';
import { Membership } from '../models';

/** Requires "Authorization: Bearer <token>" and sets req.auth.userId. */
export function requireAuth(config: Config): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    const userId = token ? verifyToken(config, token) : null;
    if (!userId) return next(unauthorized());
    req.auth = { userId };
    next();
  };
}

/**
 * For routes under /api/churches/:churchId. Loads the caller's membership in that church.
 * Non-members get 404, so church ids can't be probed.
 */
export const loadMembership: RequestHandler = async (req, _res, next) => {
  const churchId = req.params.churchId;
  if (!req.auth) return next(unauthorized());
  if (!churchId || !mongoose.isValidObjectId(churchId)) return next(notFound('Church not found'));
  const membership = await Membership.findOne({ churchId, userId: req.auth.userId });
  if (!membership) return next(notFound('Church not found'));
  req.membership = {
    id: membership.id,
    churchId: membership.churchId,
    userId: membership.userId,
    roles: membership.roles as Role[],
  };
  next();
};

/** Allows the request if the member holds any of these roles. Admins always pass. */
export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.membership) return next(unauthorized());
    if (!hasAnyRole(req.membership.roles, allowed)) {
      return next(forbidden(`This needs one of these roles: ${['admin', ...allowed].join(', ')}`));
    }
    next();
  };
}
