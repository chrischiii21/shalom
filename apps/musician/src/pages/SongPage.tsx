import { parseChordPro, suggestCapo, transposeKey } from '@setflow/shared';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ArrowIcon, ChurchSpinner, ErrorText, useAuth, useChurchPath, useLoad, type Song } from '@setflow/web';
import { ChordSheet, useViewMode, ViewSwitch } from '../components/ChordSheet';
import { KeySelect } from '../components/KeySelect';

export function SongPage() {
  const { songId = '' } = useParams();
  const base = useChurchPath();
  const { can } = useAuth();
  const [mode, setMode] = useViewMode();
  const [playKey, setPlayKey] = useState<string | null>(null);
  const { data, error, reload } = useLoad(() => api<{ song: Song }>(`${base}/songs/${songId}`), [base, songId]);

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

  const song = data?.song;
  const parsed = useMemo(() => parseChordPro(song?.chordPro ?? ''), [song?.chordPro]);

  if (error) return <ErrorText error={error} />;
  if (!song) return <ChurchSpinner inline label="Loading song…" />;

  const key = playKey ?? song.originalKey;
  const capo = suggestCapo(key).filter((c) => c.capo > 0)[0];
  const sectionById = new Map(parsed.sections.map((s) => [s.id, s.label]));
  const flowIds = song.defaultFlow?.length ? song.defaultFlow : parsed.sections.map((s) => s.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/songs" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
            <ArrowIcon dir="left" className="size-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Songs</span>
          </Link>
          <h1 className="page-title mt-1">{song.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {[song.artist, `Written in ${song.originalKey}`, song.bpm && `${song.bpm} BPM`, song.timeSig, song.ccliNumber && `CCLI ${song.ccliNumber}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {can('leader') && <Link to={`/songs/${song.id}/edit`} className="btn-ghost">Edit song</Link>}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <ViewSwitch mode={mode} onChange={setMode} />
        {mode === 'chords' && (
          <div className="flex items-center gap-1.5">
            <button type="button" className="btn-icon" aria-label="Down a semitone" onClick={() => setPlayKey(transposeKey(key, -1))}>−</button>
            <div className="w-20"><KeySelect compact value={key} onChange={setPlayKey} /></div>
            <button type="button" className="btn-icon" aria-label="Up a semitone" onClick={() => setPlayKey(transposeKey(key, 1))}>+</button>
            {playKey && playKey !== song.originalKey && (
              <button type="button" className="ml-1 text-xs font-medium text-muted hover:text-accent-ink" onClick={() => setPlayKey(null)}>
                Reset ({song.originalKey})
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="card lg:col-span-8">
          <ChordSheet chordPro={song.chordPro ?? ''} originalKey={song.originalKey} playKey={key} flow={song.defaultFlow} mode={mode} columns />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:col-span-4">
          <section className="card space-y-3">
            <h2 className="section-label">Song sheet details</h2>
            <dl className="divide-y divide-line text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-muted">Playing key</dt>
                <dd className="font-mono font-bold text-accent-ink">{key}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-muted">Original key</dt>
                <dd className="font-mono font-semibold text-ink">{song.originalKey}</dd>
              </div>
              {capo && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">Guitar capo</dt>
                  <dd className="font-medium text-ink">Capo {capo.capo} ({capo.shapeKey})</dd>
                </div>
              )}
              {song.bpm && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">Tempo</dt>
                  <dd className="font-mono text-ink tabular-nums">{song.bpm} BPM</dd>
                </div>
              )}
              {song.timeSig && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">Time signature</dt>
                  <dd className="font-mono text-ink">{song.timeSig}</dd>
                </div>
              )}
              {song.ccliNumber && (
                <div className="flex justify-between py-2">
                  <dt className="text-muted">CCLI #</dt>
                  <dd className="font-mono text-ink">{song.ccliNumber}</dd>
                </div>
              )}
            </dl>
          </section>

          {flowIds.length > 0 && (
            <section className="card space-y-3">
              <h2 className="section-label">Arrangement flow</h2>
              <div className="flex flex-wrap gap-1.5">
                {flowIds.map((id, i) => (
                  <span key={`${id}-${i}`} className="rounded-full border border-line bg-subtle/70 px-2.5 py-1 text-xs font-medium text-ink">
                    {sectionById.get(id) ?? id}
                  </span>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
