import type { Role } from '@setflow/shared';
import type { Types } from 'mongoose';
import { Church, Membership } from '../models';

export interface MembershipSummary {
  church: { id: string; name: string; logoSquareUrl?: string | null; brandColor?: string | null };
  roles: Role[];
}

/** The churches a user belongs to, with their roles in each. Used by login, register and /me. */
export async function membershipsFor(userId: string | Types.ObjectId): Promise<MembershipSummary[]> {
  const memberships = await Membership.find({ userId });
  const churches = await Church.find({ _id: { $in: memberships.map((m) => m.churchId) } });
  const byId = new Map(churches.map((church) => [church.id as string, church]));
  return memberships.flatMap((membership) => {
    const church = byId.get(String(membership.churchId));
    if (!church) return [];
    return [
      {
        church: {
          id: church.id as string,
          name: church.name,
          logoSquareUrl: church.logoSquareUrl,
          brandColor: church.brandColor,
        },
        roles: membership.roles as Role[],
      },
    ];
  });
}

/** How many admins a church has: used to stop the last admin from being removed. */
export function countAdmins(churchId: Types.ObjectId | string): Promise<number> {
  return Membership.countDocuments({ churchId, roles: 'admin' });
}
