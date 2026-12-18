import { api, ConfirmButton, ErrorText, useAuth, useChurchPath, type Post } from '@shalom/web';
import { useState, type FormEvent, type ReactNode } from 'react';

const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
const YOUTUBE_ID = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([\w-]{11})/;

/** "just now", "5 min ago", "3 days ago". */
export function timeAgo(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  if (seconds > -45) return 'just now';
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['minute', 60],
    ['hour', 3600],
    ['day', 86400],
    ['week', 604800],
  ];
  let unit: Intl.RelativeTimeFormatUnit = 'minute';
  let size = 60;
  for (const [u, s] of steps) if (-seconds >= s) [unit, size] = [u, s];
  if (-seconds >= 2_592_000) return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return format.format(Math.round(seconds / size), unit);
}

export function Initials({ name, className = 'size-9 text-xs' }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent-ink ${className}`}>
      {initials}
    </span>
  );
}

/** Post text with links made clickable. */
function Linked({ text }: { text: string }) {
  const parts: ReactNode[] = text.split(URL_PATTERN).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all font-medium text-accent-ink underline-offset-2 hover:underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
  return <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{parts}</p>;
}

/** The first YouTube link in a post, shown as a thumbnail that opens the video. */
function VideoPreview({ text }: { text: string }) {
  const url = text.match(URL_PATTERN)?.find((u) => YOUTUBE_ID.test(u));
  const id = url?.match(YOUTUBE_ID)?.[1];
  if (!url || !id) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-xl bg-black" aria-label="Open the video on YouTube">
      <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-full object-cover opacity-90 transition group-hover:opacity-100" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-black/60 text-white transition group-hover:scale-105 group-hover:bg-[#ff0033]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 size-6" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </span>
      </span>
    </a>
  );
}

export function Composer({ onPosted, compact = false }: { onPosted: (post: Post) => void; compact?: boolean }) {
  const base = useChurchPath();
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const { post } = await api<{ post: Post }>(`${base}/posts`, { body: { body } });
      setBody('');
      onPosted(post);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex items-start gap-3">
      {!compact && <Initials name={user?.name ?? '?'} />}
      <div className="min-w-0 flex-1 space-y-2">
        <label className="sr-only" htmlFor={compact ? 'post-compact' : 'post'}>
          Share something with the team
        </label>
        <textarea
          id={compact ? 'post-compact' : 'post'}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit(e);
          }}
          rows={compact ? 2 : 3}
          maxLength={2000}
          placeholder="Share a song, a practice time or a prayer request…"
          className="field resize-none"
        />
        <ErrorText error={error} />
        <div className="flex justify-end">
          <button className="btn h-9 px-4 text-sm" disabled={busy || !body.trim()}>
            {busy ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>
    </form>
  );
}

export function PostCard({ post, onChange, onDelete }: { post: Post; onChange: (post: Post) => void; onDelete: (id: string) => void }) {
  const base = useChurchPath();
  const { user, can } = useAuth();
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const canDelete = post.author.id === user?.id || can('admin');

  const run = async (request: () => Promise<{ post: Post }>) => {
    setError(null);
    try {
      onChange((await request()).post);
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  };
  const like = () => run(() => api(`${base}/posts/${post.id}/like`, { method: 'POST' }));
  const addComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    if (await run(() => api(`${base}/posts/${post.id}/comments`, { body: { body: comment } }))) setComment('');
  };
  const remove = async () => {
    try {
      await api(`${base}/posts/${post.id}`, { method: 'DELETE' });
      onDelete(post.id);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <article className="card space-y-3">
      <header className="flex items-center gap-3">
        <Initials name={post.author.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{post.author.name}</p>
          <p className="text-xs text-muted">
            <time dateTime={post.createdAt} title={new Date(post.createdAt).toLocaleString()}>
              {timeAgo(post.createdAt)}
            </time>
          </p>
        </div>
        {canDelete && (
          <ConfirmButton title="Delete post" confirmLabel="Delete" onConfirm={remove} className="btn-ghost h-8 px-2.5 text-xs text-muted">
            Delete
          </ConfirmButton>
        )}
      </header>

      <Linked text={post.body} />
      <VideoPreview text={post.body} />

      <div className="flex items-center gap-1 border-t border-line pt-2 text-sm">
        <button
          type="button"
          onClick={like}
          aria-pressed={post.liked}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 font-medium transition hover:bg-subtle ${post.liked ? 'text-live' : 'text-muted'}`}
        >
          <svg viewBox="0 0 24 24" fill={post.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" className="size-[18px]" aria-hidden="true">
            <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
          </svg>
          {post.liked ? 'Liked' : 'Like'}
          {post.likeCount > 0 && <span className="tabular-nums">{post.likeCount}</span>}
        </button>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 font-medium text-muted transition hover:bg-subtle"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" className="size-[18px]" aria-hidden="true">
            <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" />
          </svg>
          {post.comments.length === 0 ? 'Comment' : `${post.comments.length} ${post.comments.length === 1 ? 'comment' : 'comments'}`}
        </button>
      </div>

      {open && (
        <div className="space-y-3">
          {post.comments.map((c, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <Initials name={c.author.name} className="size-7 text-[10px]" />
              <div className="min-w-0 flex-1 rounded-2xl bg-subtle px-3 py-2">
                <p className="text-xs">
                  <span className="font-semibold text-ink">{c.author.name}</span>{' '}
                  <span className="text-faint">{timeAgo(c.createdAt)}</span>
                </p>
                <p className="text-sm whitespace-pre-wrap text-ink">{c.body}</p>
              </div>
            </div>
          ))}
          <form onSubmit={addComment} className="flex gap-2">
            <label className="sr-only" htmlFor={`comment-${post.id}`}>
              Write a comment
            </label>
            <input
              id={`comment-${post.id}`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              placeholder="Write a comment…"
              className="field"
            />
            <button className="btn shrink-0 px-4 text-sm" disabled={!comment.trim()}>
              Send
            </button>
          </form>
        </div>
      )}
      <ErrorText error={error} />
    </article>
  );
}
