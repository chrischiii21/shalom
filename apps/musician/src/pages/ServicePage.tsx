import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api, ArrowIcon, ChurchSpinner, ErrorText, useAuth, useChurchPath, useLoad, type ServiceDetail } from '@shalom/web';
import { ChordSheet, useViewMode, ViewSwitch } from '../components/ChordSheet';

const CACHE_KEY = 'shalom.lastLineup';

/** The last opened lineup, kept on the phone for practice without signal. */
export function cachedLineup(): ServiceDetail | null {
  return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
}

export function ServicePage() {
  const { serviceId = '' } = useParams();
  const base = useChurchPath();
  const { can } = useAuth();
  const [mode, setMode] = useViewMode();
  const saved = (useLocation().state as { saved?: string } | null)?.saved;
  const { data, error, reload } = useLoad(async () => {
    try {
      const detail = await api<ServiceDetail>(`${base}/services/${serviceId}`);
      localStorage.setItem(CACHE_KEY, JSON.stringify(detail));
      return { detail, offline: false };
    } catch (err) {
      const cached = cachedLineup();
      if (cached?.service.id === serviceId && (err as { status?: number }).status === 0) return { detail: cached, offline: true };
      throw err;
    }
  }, [base, serviceId]);

  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible') reload();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [reload]);

  if (error) return <ErrorText error={error} />;
  if (!data) return <ChurchSpinner inline label="Loading service…" />;
  const { service, lineup, songs } = data.detail;
  const songById = new Map(songs.map((s) => [s.id, s]));

  return (
    <div className="space-y-5">
      {data.offline && (
        <p role="status" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-medium text-warn">
          You&apos;re offline. Showing the copy saved on this phone.
        </p>
      )}
      <Link to="/services" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
        <ArrowIcon dir="left" className="size-4 transition-transform group-hover:-translate-x-0.5" />
        <span>Services</span>
      </Link>
      {saved && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-ready/25 bg-ready-soft px-4 py-3 text-ink">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ready text-sm font-bold text-white">
            ✓
          </span>
          <p className="text-sm">
            <span className="block font-semibold">
              {saved === 'submitted' ? 'Lineup sent to the team' : saved === 'draft' ? 'Draft saved' : 'Changes saved'}
            </span>
            <span className="text-muted">
              {saved === 'draft' ? 'Only leaders see it until you submit.' : 'Musicians see it now. The projector console syncs it automatically.'}
            </span>
          </p>
        </div>
      )}

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">{service.title}</p>
            <h1 className="page-title mt-1">
              {new Date(service.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {lineup?.leader && (
                <span className="rounded-lg bg-subtle px-2.5 py-1 font-medium text-ink">
                  Leader: {lineup.leader.name}
                </span>
              )}
              {lineup && (
                <span
                  className={`chip ${
                    lineup.status === 'submitted'
                      ? 'border border-ready/25 bg-ready-soft text-ready'
                      : 'border border-warn/25 bg-warn-soft text-warn'
                  }`}
                >
                  {lineup.status === 'submitted' ? 'Ready' : 'Draft'}
                </span>
              )}
            </div>
          </div>
          {!data.offline && (can('leader') || can('pastor')) && (
            <div className="flex flex-wrap gap-2">
              {can('leader') && (
                <Link to={`/services/${service.id}/edit`} className="btn-ghost">
                  Edit lineup
                </Link>
              )}
              {can('pastor') && (
                <Link to={`/services/${service.id}/sermon`} className="btn-ghost">
                  Sermon
                </Link>
              )}
            </div>
          )}
        </div>
        {lineup?.notes && (
          <p className="rounded-xl border border-line bg-subtle/60 px-4 py-3 text-sm whitespace-pre-line text-ink">
            {lineup.notes}
          </p>
        )}
      </section>

      {!lineup || lineup.entries.length === 0 ? (
        <p className="card py-10 text-center text-muted">The lineup hasn&apos;t been made yet.</p>
      ) : (
        <>
          <nav aria-label="Songs" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {lineup.entries.map((entry, i) => (
              <a
                key={i}
                href={`#song-${i}`}
                className="glass-strong flex shrink-0 items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm font-medium text-ink transition hover:border-accent"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-accent font-mono text-xs font-bold text-white tabular-nums">
                  {i + 1}
                </span>
                <span className="max-w-[10rem] truncate">{songById.get(entry.songId)?.title ?? 'Removed song'}</span>
                <span className="font-mono text-xs font-semibold text-accent-ink">{entry.key}</span>
              </a>
            ))}
          </nav>

          <div className="sticky top-14 z-10 -mx-4 px-4 py-2 lg:top-2">
            <ViewSwitch mode={mode} onChange={setMode} />
          </div>

          {lineup.entries.map((entry, i) => {
            const song = songById.get(entry.songId);
            if (!song?.chordPro) return null;
            return (
              <article key={i} id={`song-${i}`} className="card scroll-mt-32 space-y-4">
                <header className="flex items-start gap-3.5 border-b border-line pb-4">
                  <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-accent text-white shadow-xs">
                    <span className="font-mono text-[9px] font-semibold uppercase opacity-85">Key</span>
                    <span className="font-mono text-lg leading-none font-bold">{entry.key}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg leading-tight font-bold text-ink">
                      <span className="mr-1.5 font-mono text-sm font-semibold text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                      {song.title}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {[song.artist, song.bpm && `${song.bpm} BPM`, song.timeSig, mode === 'numbers' && `numbers from ${song.originalKey}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {entry.notes && <p className="mt-1.5 text-sm font-medium text-warn">{entry.notes}</p>}
                  </div>
                </header>
                <ChordSheet chordPro={song.chordPro} originalKey={song.originalKey} playKey={entry.key} flow={entry.flow} mode={mode} />
              </article>
            );
          })}

          <div className="glass rounded-2xl border-dashed px-4 py-6 text-center">
            <p className="font-semibold text-ink">End of the set</p>
            <p className="mt-0.5 text-sm text-muted">
              {lineup.entries.length} {lineup.entries.length === 1 ? 'song' : 'songs'} · see you on{' '}
              {new Date(service.date).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}
            </p>
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline"
            >
              <span>Back to the top</span>
              <ArrowIcon dir="up" className="size-3.5" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}
