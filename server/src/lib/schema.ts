import type { SchemaOptions } from 'mongoose';

/**
 * Shared schema options: timestamps, and JSON output with `id` instead of `_id`,
 * no `__v`, and never a password hash.
 */
export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: false,
    versionKey: false,
    transform(_doc: unknown, ret: Record<string, unknown>) {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.passwordHash;
      return ret;
    },
  },
} satisfies SchemaOptions;

/** Options for embedded sub-documents that don't need their own id. */
export const subSchemaOptions = { _id: false } satisfies SchemaOptions;
