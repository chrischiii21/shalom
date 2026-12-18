import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from '../lib/schema';

/** A comment on a team post. */
const commentSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true },
  },
  { ...baseSchemaOptions, timestamps: { createdAt: true, updatedAt: false } },
);

/** A post on the church's team feed: news, a song link, a prayer request. */
const postSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true },
    /** Users who liked the post. */
    likes: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    comments: { type: [commentSchema], default: [] },
  },
  baseSchemaOptions,
);
postSchema.index({ churchId: 1, createdAt: -1 });

export type PostFields = InferSchemaType<typeof postSchema>;
export type PostDoc = HydratedDocument<PostFields>;
export const Post = model('Post', postSchema);
