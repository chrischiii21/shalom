import { ROLES, isValidKey } from '@setflow/shared';
import { z } from 'zod';

export const roleSchema = z.enum(ROLES);
export const rolesSchema = z.array(roleSchema).min(1, 'Pick at least one role').transform((roles) => [...new Set(roles)]);

export const keySchema = z.string().trim().refine(isValidKey, 'Use a key like G, Bb or F#m');

export const hexColorSchema = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #2563eb');

export const urlOrEmptySchema = z.union([
  z.string().trim().url(),
  z.string().trim().regex(/^\/uploads\/[a-zA-Z0-9/_.-]+$/),
  z.literal(''),
]);

/** Escape user text before using it inside a RegExp. */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
