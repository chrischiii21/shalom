import { ROLES } from '@setflow/shared';
import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from '../lib/schema';

/** An invite link an admin shares (e.g. in the worship team's group chat) to add members. */
const inviteSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    roles: { type: [{ type: String, enum: ROLES }], required: true },
    /** Optional: who the invite is meant for. Not enforced, shown to admins. */
    email: { type: String, lowercase: true, trim: true },
    /** How many people can join with this link. 0 = unlimited until it expires. */
    maxUses: { type: Number, default: 0, min: 0 },
    uses: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  baseSchemaOptions,
);

export type InviteFields = InferSchemaType<typeof inviteSchema>;
export type InviteDoc = HydratedDocument<InviteFields>;
export const Invite = model('Invite', inviteSchema);

export function inviteIsUsable(invite: InviteFields, now = new Date()): boolean {
  if (invite.revokedAt) return false;
  if (invite.expiresAt.getTime() <= now.getTime()) return false;
  if (invite.maxUses > 0 && invite.uses >= invite.maxUses) return false;
  return true;
}
