import { ROLES } from '@setflow/shared';
import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from '../lib/schema';

/** Links a user to a church with one or more roles. */
const membershipSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    inviteId: { type: Schema.Types.ObjectId, ref: 'Invite', index: true },
    roles: {
      type: [{ type: String, enum: ROLES }],
      validate: { validator: (roles: string[]) => roles.length > 0, message: 'A member needs at least one role' },
    },
  },
  baseSchemaOptions,
);

membershipSchema.index({ userId: 1, churchId: 1 }, { unique: true });

export type MembershipFields = InferSchemaType<typeof membershipSchema>;
export type MembershipDoc = HydratedDocument<MembershipFields>;
export const Membership = model('Membership', membershipSchema);
