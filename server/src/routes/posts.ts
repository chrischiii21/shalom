import { Router, type Request } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { Post, User, type PostDoc } from '../models';

const PostSchema = z.object({ body: z.string().trim().min(1, 'Write something first').max(2000, 'Keep posts under 2000 characters') });
const CommentSchema = z.object({ body: z.string().trim().min(1, 'Write a comment first').max(1000, 'Keep comments under 1000 characters') });
const PAGE = 30;

/** Routes under /api/churches/:churchId/posts: the team feed. Every member can read, post, like and comment. */
export function postsRouter(): Router {
  const router = Router({ mergeParams: true });

  // Newest first; ?before=<ISO date> for the next page.
  router.get('/', async (req, res) => {
    const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null;
    if (before && Number.isNaN(before.getTime())) throw badRequest('Use a date like 2026-12-06T10:00:00Z for before');
    const posts = await Post.find({
      churchId: req.membership!.churchId,
      ...(before ? { createdAt: { $lt: before } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(PAGE);
    res.json({ posts: await present(req, posts), hasMore: posts.length === PAGE });
  });

  router.post('/', async (req, res) => {
    const { body } = PostSchema.parse(req.body);
    const post = await Post.create({ churchId: req.membership!.churchId, authorId: req.membership!.userId, body });
    res.status(201).json({ post: (await present(req, [post]))[0] });
  });

  // Toggles the caller's like.
  router.post('/:postId/like', async (req, res) => {
    const post = await findPost(req);
    const me = req.membership!.userId;
    const liked = post.likes.some((id) => id.equals(me));
    await Post.updateOne({ _id: post._id }, liked ? { $pull: { likes: me } } : { $addToSet: { likes: me } });
    res.json({ post: (await present(req, [await findPost(req)]))[0] });
  });

  router.post('/:postId/comments', async (req, res) => {
    const { body } = CommentSchema.parse(req.body);
    const post = await findPost(req);
    post.comments.push({ authorId: req.membership!.userId, body });
    await post.save();
    res.status(201).json({ post: (await present(req, [post]))[0] });
  });

  // The author can delete their post; admins can delete any.
  router.delete('/:postId', async (req, res) => {
    const post = await findPost(req);
    const mine = post.authorId.equals(req.membership!.userId);
    if (!mine && !req.membership!.roles.includes('admin')) throw forbidden('Only the author or an admin can delete this post');
    await post.deleteOne();
    res.status(204).end();
  });

  return router;
}

async function findPost(req: Request): Promise<PostDoc> {
  const { postId } = req.params;
  if (typeof postId !== 'string' || !mongoose.isValidObjectId(postId)) throw notFound('Post not found');
  const post = await Post.findOne({ _id: postId, churchId: req.membership!.churchId });
  if (!post) throw notFound('Post not found');
  return post;
}

/** Posts as JSON with author names, like counts and whether the caller liked them. */
async function present(req: Request, posts: PostDoc[]) {
  const ids = new Set<string>();
  for (const post of posts) {
    ids.add(String(post.authorId));
    for (const comment of post.comments) ids.add(String(comment.authorId));
  }
  const users = await User.find({ _id: { $in: [...ids] } }).select('name');
  const names = new Map(users.map((u) => [u.id as string, u.name]));
  const author = (id: mongoose.Types.ObjectId) => ({ id: String(id), name: names.get(String(id)) ?? 'Former member' });
  const me = req.membership!.userId;
  return posts.map((post) => ({
    id: post.id as string,
    author: author(post.authorId),
    body: post.body,
    createdAt: post.get('createdAt') as Date,
    likeCount: post.likes.length,
    liked: post.likes.some((id) => id.equals(me)),
    comments: post.comments.map((c) => ({
      author: author(c.authorId),
      body: c.body,
      createdAt: c.get('createdAt') as Date,
    })),
  }));
}
