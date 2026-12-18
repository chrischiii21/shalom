import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ArrowIcon, ConfirmButton, ErrorText, formatDate, Select, useAuth, useChurchPath, useLoad, type LineupEntry, type ServiceDetail, type Song, type User } from '@shalom/web';
import { FlowEditor } from '../components/FlowEditor';
import { KeySelect } from '../components/KeySelect';

export function LineupEditor() {
  const { serviceId = '' } = useParams();
  const base = useChurchPath();
  const navigate = useNavigate();
  const { can } = useAuth();
  const detail = useLoad(() => api<ServiceDetail>(`${base}/services/${serviceId}`), [base, serviceId]);
  const library = useLoad(() => api<{ songs: Song[] }>(`${base}/songs`), [base]);
  const members = useLoad(() => api<{ members: { user: User }[] }>(`${base}/members`), [base]);

  const [entries, setEntries] = useState<LineupEntry[]>([]);
  const [leaderId, setLeaderId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const lineup = detail.data?.lineup;
    if (!lineup) return;
    setEntries(lineup.entries);
    setLeaderId(lineup.leaderId ?? '');
    setNotes(lineup.notes ?? '');
  }, [detail.data]);

  if (detail.error) return <ErrorText error={detail.error} />;
  if (!detail.data || !library.data) return <p className="text-muted">Loading…</p>;
  const { service, lineup } = detail.data;
  const songs = library.data.songs;
  const songById = new Map(songs.map((s) => [s.id, s]));
  const submitted = lineup?.status === 'submitted';

  const update = (i: number, patch: Partial<LineupEntry>) => setEntries(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const move = (i: number, by: number) => {
    const next = [...entries];
    const [entry] = next.splice(i, 1);
    next.splice(i + by, 0, entry!);
    setEntries(next);
  };
  const addSong = (songId: string) => {
    const song = songById.get(songId);
    if (song) setEntries([...entries, { songId, key: song.originalKey, flow: song.defaultFlow }]);
  };

  const save = async (status?: 'draft' | 'submitted') => {
    setBusy(true);
    setError(null);
    try {
      await api(`${base}/services/${serviceId}/lineup`, {
        method: 'PUT',
        body: { entries, leaderId: leaderId || null, notes, ...(status ? { status } : {}) },
      });
      navigate(`/services/${serviceId}`, { state: { saved: status ?? 'changes' } });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Link to={`/services/${serviceId}`} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
          <ArrowIcon dir="left" className="size-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Back</span>
        </Link>
        <h1 className="title mt-1">Lineup for {formatDate(service.date)}</h1>
        {submitted && <p className="mt-0.5 text-sm text-muted">Submitted. Changes you save now go straight to the team and the console.</p>}
      </div>

      <div className="card grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="leader">Worship leader</label>
          <Select
            id="leader"
            value={leaderId}
            onChange={setLeaderId}
            options={[
              { value: '', label: 'Not set' },
              ...(members.data?.members.map(({ user }) => ({ value: user.id, label: user.name })) ?? []),
            ]}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">Notes for the team</label>
          <textarea id="notes" className="field" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} autoComplete="off" />
        </div>
      </div>

      <ol className="space-y-3">
        {entries.map((entry, i) => {
          const song = songById.get(entry.songId);
          return (
            <li key={i} className="card space-y-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-semibold text-ink">{song?.title ?? 'Removed song'}</span>
                <span className="ml-auto flex gap-1">
                  <button type="button" className="btn-icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    <ArrowIcon dir="chevron-up" className="size-4" />
                  </button>
                  <button type="button" className="btn-icon" disabled={i === entries.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                    <ArrowIcon dir="chevron-down" className="size-4" />
                  </button>
                  <button type="button" className="btn-icon text-live" onClick={() => setEntries(entries.filter((_, j) => j !== i))} aria-label="Remove song">✕</button>
                </span>
              </div>
              <div className="grid grid-cols-[8rem_1fr] items-start gap-3">
                <div>
                  <label className="label" htmlFor={`key-${i}`}>Key</label>
                  <KeySelect id={`key-${i}`} value={entry.key} onChange={(key) => update(i, { key })} />
                  {song && <p className="mt-1 text-xs text-muted">Written in {song.originalKey}</p>}
                </div>
                <div>
                  <label className="label" htmlFor={`note-${i}`}>Notes</label>
                  <input id={`note-${i}`} className="field" value={entry.notes ?? ''} onChange={(e) => update(i, { notes: e.target.value })} placeholder="e.g. Acoustic intro" autoComplete="off" />
                </div>
              </div>
              {song && (
                <div>
                  <span className="label">Flow</span>
                  <FlowEditor sections={song.sections} flow={entry.flow} defaultFlow={song.defaultFlow} onChange={(flow) => update(i, { flow })} />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="card">
        <label className="label" htmlFor="add">Add a song</label>
        <Select
          id="add"
          value=""
          onChange={addSong}
          searchable
          placeholder="Choose from the song library…"
          options={songs.map((song) => ({
            value: song.id,
            label: song.title,
            hint: [song.artist, `Key ${song.originalKey}`].filter(Boolean).join(' · '),
          }))}
        />
        {songs.length === 0 && (
          <p className="mt-2 text-sm text-muted">The library is empty. <Link to="/songs/new" className="text-accent-ink underline">Add a song</Link> first.</p>
        )}
      </div>

      <ErrorText error={error} />
      <div className="flex flex-wrap gap-2">
        {submitted ? (
          <button className="btn" disabled={busy} onClick={() => save()}>Save changes</button>
        ) : (
          <>
            <button className="btn" disabled={busy || entries.length === 0} onClick={() => save('submitted')}>Submit lineup</button>
            <button className="btn-ghost" disabled={busy} onClick={() => save('draft')}>Save draft</button>
          </>
        )}
        {can('admin') && (
          <span className="ml-auto">
            <ConfirmButton
              title="Delete this service and its lineup?"
              confirmLabel="Delete"
              onConfirm={() => api(`${base}/services/${serviceId}`, { method: 'DELETE' }).then(() => navigate('/services'), (e: Error) => setError(e.message))}
            >
              Delete service
            </ConfirmButton>
          </span>
        )}
      </div>
    </div>
  );
}
