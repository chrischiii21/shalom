import { useDeferredValue, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ArrowIcon, ErrorText, Toast, useAuth, useChurchPath, useLoad, type Song } from '@setflow/web';

const SONGS_CACHE_PREFIX = 'setflow.songs.';

export function SongsPage() {
  const base = useChurchPath();
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim());
  const [starter, setStarter] = useState<string | null>(null);
  const cacheKey = `${SONGS_CACHE_PREFIX}${base}`;
  const addStarter = () =>
    api<{ added: string[] }>(`${base}/songs/starter`, { method: 'POST' }).then(
      ({ added }) => {
        setStarter(added.length ? `Added ${added.length} hymns: ${added.join(', ')}.` : 'All the starter hymns are already in your library.');
        list.reload();
      },
      (e: Error) => setStarter(e.message),
    );
  const list = useLoad(async () => {
    try {
      const res = await api<{ songs: Song[] }>(`${base}/songs${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      if (!query) localStorage.setItem(cacheKey, JSON.stringify(res.songs));
      return { songs: res.songs, offline: false };
    } catch (err) {
      if ((err as { status?: number }).status === 0) {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const cached = JSON.parse(raw) as Song[];
          const lower = query.toLowerCase();
          const songs = lower
            ? cached.filter((s) => `${s.title} ${s.artist ?? ''} ${(s.tags ?? []).join(' ')}`.toLowerCase().includes(lower))
            : cached;
          return { songs, offline: true };
        }
      }
      throw err;
    }
  }, [base, cacheKey, query]);

  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible') list.reload();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [list.reload]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Song library</p>
          <h1 className="page-title mt-1.5">Songs</h1>
        </div>
        {can('leader') && (
          <span className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={addStarter} title="Public-domain hymns with chords, ready to use">
              Starter hymns
            </button>
            <Link to="/songs/new" className="btn">Add song</Link>
          </span>
        )}
      </div>

      <div className="relative">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          type="search"
          aria-label="Search songs"
          placeholder="Search by title, artist or tag"
          enterKeyHint="search"
          autoComplete="off"
          className="field pl-10"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {list.data?.offline && (
        <p role="status" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-medium text-warn">
          You&apos;re offline. Showing the synced songs saved on this device.
        </p>
      )}
      <Toast message={starter} onClose={() => setStarter(null)} />
      <ErrorText error={list.error} />

      <ul className="glass divide-y divide-line overflow-hidden rounded-2xl">
        {list.data?.songs.map((song) => (
          <li key={song.id}>
            <Link to={`/songs/${song.id}`} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-subtle/60">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent-soft font-mono text-sm font-bold text-accent-ink">
                {song.originalKey}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{song.title}</span>
                {song.artist && <span className="block truncate text-sm text-muted">{song.artist}</span>}
              </span>
              <ArrowIcon dir="chevron-right" className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
            </Link>
          </li>
        ))}
        {list.data?.songs.length === 0 && (
          <li className="space-y-3 px-4 py-10 text-center text-muted">
            <p>{query ? `No songs match "${query}".` : 'The song library is empty.'}</p>
            {can('leader') && (
              <span className="flex flex-wrap justify-center gap-2">
                <Link to="/songs/new" className="btn">{query ? 'Add it as a new song' : 'Add your first song'}</Link>
                {!query && (
                  <button type="button" className="btn-ghost" onClick={addStarter}>
                    Load 8 classic hymns
                  </button>
                )}
              </span>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}
