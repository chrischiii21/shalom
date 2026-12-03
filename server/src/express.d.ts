import type { Role } from '@shalom/shared';
import type { Types } from 'mongoose';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      auth?: { userId: string };
      /** Set by loadMembership for routes under /api/churches/:churchId. */
      membership?: { id: string; churchId: Types.ObjectId; userId: Types.ObjectId; roles: Role[] };
    }
  }
}

export {};
