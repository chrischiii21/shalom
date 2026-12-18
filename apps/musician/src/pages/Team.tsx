import { api, ErrorText, PageHeader, useAuth, useChurchPath, useLiveLoad, type Post } from '@shalom/web';
import { useState } from 'react';
import { Composer, PostCard } from '../components/Feed';

type Page = { posts: Post[]; hasMore: boolean };

/** The team feed: posts, likes and comments for everyone in the church. */
export function TeamPage() {
  const base = useChurchPath();
  const { current } = useAuth();
  // Refreshes every 20 seconds while open, so new posts from the team appear on their own.
  const feed = useLiveLoad(() => api<Page>(`${base}/posts`), [base], 20_000);
  const [older, setOlder] = useState<Post[]>([]);
  const [hasMore, setHasMore] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = feed.data?.posts ?? [];
  const seen = new Set(latest.map((p) => p.id));
  const posts = [...latest, ...older.filter((p) => !seen.has(p.id))];
  const more = hasMore ?? feed.data?.hasMore ?? false;

  const replace = (post: Post) => {
    feed.setData((d) => (d ? { ...d, posts: d.posts.map((p) => (p.id === post.id ? post : p)) } : d));
    setOlder((list) => list.map((p) => (p.id === post.id ? post : p)));
  };
  const remove = (id: string) => {
    feed.setData((d) => (d ? { ...d, posts: d.posts.filter((p) => p.id !== id) } : d));
    setOlder((list) => list.filter((p) => p.id !== id));
  };
  const loadMore = async () => {
    const last = posts.at(-1);
    if (!last) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await api<Page>(`${base}/posts?before=${encodeURIComponent(last.createdAt)}`);
      setOlder((list) => [...list, ...page.posts]);
      setHasMore(page.hasMore);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader kicker={current?.church.name} title="Team" />
      <section className="card">
        <Composer onPosted={(post) => feed.setData((d) => ({ posts: [post, ...(d?.posts ?? [])], hasMore: d?.hasMore ?? false }))} />
      </section>

      <ErrorText error={feed.error} />
      {!feed.data && !feed.error && <div className="glass h-48 animate-pulse rounded-2xl" aria-label="Loading" />}
      {feed.data && posts.length === 0 && (
        <p className="card py-10 text-center text-muted">No posts yet. Share a song link or the practice time to get things started.</p>
      )}

      {posts.map((post) => (
        <PostCard key={post.id} post={post} onChange={replace} onDelete={remove} />
      ))}

      <ErrorText error={error} />
      {more && (
        <div className="text-center">
          <button type="button" className="btn-ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Show older posts'}
          </button>
        </div>
      )}
    </div>
  );
}
