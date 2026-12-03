/** Roles a member can hold in a church. One person can hold several. */
export const ROLES = ['admin', 'leader', 'musician', 'pastor', 'operator'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  leader: 'Worship leader',
  musician: 'Musician or singer',
  pastor: 'Pastor',
  operator: 'Projector operator',
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** True when the member holds at least one of the allowed roles. Admins pass every check. */
export function hasAnyRole(memberRoles: readonly Role[], allowed: readonly Role[]): boolean {
  if (memberRoles.includes('admin')) return true;
  return allowed.some((role) => memberRoles.includes(role));
}
