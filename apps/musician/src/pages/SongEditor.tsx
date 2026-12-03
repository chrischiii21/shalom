import {
  autoFormatSongText,
  defaultFlow,
  isValidKey,
  parseChordPro,
  SECTION_HEADER_RE,
  SECTION_INFO,
  type SectionType,
} from '@setflow/shared';
import { useEffect, useMemo, useState, type ClipboardEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ArrowIcon, ConfirmButton, ErrorText, Select, Toast, useChurchPath, type Song } from '@setflow/web';
import { ChordSheet } from '../components/ChordSheet';
import { FlowEditor } from '../components/FlowEditor';
import { KeySelect } from '../components/KeySelect';

interface EditableSection {
  uid: string;
  label: string;
  body: string;
}

const SECTION_PRESETS: { type: SectionType; label: string }[] = [
  { type: 'verse', label: 'Verse' },
  { type: 'chorus', label: 'Chorus' },
  { type: 'pre-chorus', label: 'Pre-Chorus' },
  { type: 'bridge', label: 'Bridge' },
  { type: 'intro', label: 'Intro' },
  { type: 'outro', label: 'Outro' },
  { type: 'tag', label: 'Tag' },
];

const LABEL_OPTIONS = [
  'Verse 1', 'Verse 2', 'Verse 3', 'Verse 4',
  'Chorus', 'Chorus 2',
  'Pre-Chorus', 'Pre-Chorus 2',
  'Bridge', 'Bridge 2',
  'Intro', 'Outro', 'Tag', 'Instrumental',
].map((l) => ({ value: l, label: l }));

let nextUid = 1;
const uid = () => `sec-${nextUid++}`;

function parseTextToSections(chordPro: string): EditableSection[] {
  const cleaned = chordPro.replace(/\r\n?/g, '\n').trim();
  if (!cleaned) return [{ uid: uid(), label: 'Verse 1', body: '' }];

  const blocks: EditableSection[] = [];
  let currentLabel: string | null = null;
  let currentLines: string[] = [];

  const flush = () => {
    const body = currentLines.join('\n').trim();
    if (currentLabel !== null || body) {
      blocks.push({ uid: uid(), label: currentLabel ?? 'Verse 1', body });
    }
    currentLines = [];
  };

  for (const rawLine of cleaned.split('\n')) {
    const trimmed = rawLine.trim();
    const startDirective = trimmed.match(/^\{\s*(?:start_of_[a-z_-]+|so[vcb])\s*(?::\s*(.*?))?\s*\}$/i);
    if (startDirective) {
      flush();
      const word = trimmed.match(/start_of_([a-z_-]+)|so([vcb])/i);
      const fallback = word?.[1] || word?.[2] || 'Verse';
      currentLabel = startDirective[1]?.trim() || fallback.charAt(0).toUpperCase() + fallback.slice(1);
      continue;
    }
    if (/^\{\s*(?:end_of_[a-z_-]+|eo[vcb])\s*\}$/i.test(trimmed)) {
      flush();
      currentLabel = null;
      continue;
    }
    if (/^\{\s*(?:title|t|artist|subtitle|st|key|tempo|time|ccli)\s*:/i.test(trimmed)) {
      continue;
    }
    if (SECTION_HEADER_RE.test(trimmed)) {
      flush();
      currentLabel = trimmed.replace(/^[\[\(*_]+|[\]\)*_:]+$/g, '').trim();
      continue;
    }
    currentLines.push(rawLine);
  }
  flush();

  return blocks.length > 0 ? blocks : [{ uid: uid(), label: 'Verse 1', body: '' }];
}

function serializeSections(sections: EditableSection[]): string {
  const nonEmpty = sections.filter((s) => s.body.trim() !== '');
  if (nonEmpty.length === 0) return '';
  return sections
    .filter((s) => s.label.trim() || s.body.trim())
    .map((s) => `${s.label.trim() || 'Verse 1'}\n${s.body.trim()}`)
    .join('\n\n');
}

const EXAMPLE = `A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a wretch like [D]me`;

export function SongEditor() {
  const { songId } = useParams();
  const base = useChurchPath();
  const navigate = useNavigate();
  const [song, setSong] = useState({ title: '', artist: '', originalKey: 'G', bpm: '', timeSig: '', ccliNumber: '', chordPro: '' });
  const [sectionsState, setSectionsState] = useState<EditableSection[]>([{ uid: uid(), label: 'Verse 1', body: '' }]);
  const [editorMode, setEditorMode] = useState<'sections' | 'raw'>('sections');
  const [flow, setFlow] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [keyEdited, setKeyEdited] = useState(false);

  useEffect(() => {
    if (!songId) return;
    api<{ song: Song }>(`${base}/songs/${songId}`).then(
      ({ song: s }) => {
        const text = s.chordPro ?? '';
        setSong({
          title: s.title,
          artist: s.artist ?? '',
          originalKey: s.originalKey,
          bpm: s.bpm ? String(s.bpm) : '',
          timeSig: s.timeSig ?? '',
          ccliNumber: s.ccliNumber ?? '',
          chordPro: text,
        });
        setSectionsState(parseTextToSections(text));
        setFlow(s.defaultFlow);
      },
      (e: Error) => setError(e.message),
    );
  }, [base, songId]);

  const activeChordPro = editorMode === 'sections' ? serializeSections(sectionsState) : song.chordPro;

  const syncFromRaw = (raw: string, showToast = false) => {
    const formatted = autoFormatSongText(raw);
    const detectedKey = formatted.meta.key && isValidKey(formatted.meta.key) ? formatted.meta.key : undefined;
    setSong((prev) => ({
      ...prev,
      chordPro: formatted.chordPro,
      title: prev.title || formatted.meta.title || '',
      artist: prev.artist || formatted.meta.artist || '',
      originalKey: !keyEdited && detectedKey ? detectedKey : prev.originalKey,
      bpm: prev.bpm || (formatted.meta.tempo ? String(formatted.meta.tempo) : ''),
    }));
    setSectionsState(parseTextToSections(formatted.chordPro));
    if (showToast && (formatted.converted || detectedKey)) {
      const keyMsg = !keyEdited && detectedKey ? ` Key detected: ${detectedKey}.` : '';
      setNotice(`Formatted pasted lyrics, chords, and song sections automatically.${keyMsg}`);
    }
  };

  const switchMode = (nextMode: 'sections' | 'raw') => {
    if (nextMode === editorMode) return;
    if (nextMode === 'raw') {
      setSong((prev) => ({ ...prev, chordPro: serializeSections(sectionsState) }));
    } else {
      const formatted = autoFormatSongText(song.chordPro);
      setSong((prev) => ({ ...prev, chordPro: formatted.chordPro }));
      setSectionsState(parseTextToSections(formatted.chordPro));
    }
    setEditorMode(nextMode);
  };

  const addSectionPart = (type: SectionType) => {
    const info = SECTION_INFO[type];
    const existingCount = sectionsState.filter((s) => s.label.toLowerCase().startsWith(info.label.toLowerCase())).length;
    const label = type === 'verse' || existingCount > 0 ? `${info.label} ${existingCount + 1}` : info.label;
    setSectionsState((prev) => [...prev, { uid: uid(), label, body: '' }]);
  };

  const updateSection = (index: number, patch: Partial<EditableSection>) => {
    setSectionsState((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const moveSection = (index: number, by: -1 | 1) => {
    setSectionsState((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item!);
      return next;
    });
  };

  const onSectionPaste = (index: number, e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    const currentBody = sectionsState[index]?.body ?? '';
    // If pasting a full multi-section song from Google into an empty section box, auto-format and split into all sections!
    const hasHeadersOrMultiStanzas =
      pasted.split(/\r?\n/).some((l) => SECTION_HEADER_RE.test(l.trim())) || pasted.trim().split(/\n\s*\n+/).length > 1;
    if (!currentBody.trim() && sectionsState.length === 1 && !sectionsState[0]!.body.trim() && hasHeadersOrMultiStanzas) {
      e.preventDefault();
      syncFromRaw(pasted, true);
      return;
    }
    // Otherwise if pasting chords-above-lyrics into this single section, convert just this section cleanly.
    const formatted = autoFormatSongText(pasted);
    if (!currentBody.trim() && formatted.converted) {
      e.preventDefault();
      updateSection(index, { body: formatted.chordPro });
      setNotice('Converted pasted chords and lyrics automatically.');
    }
  };

  const onRawPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    const el = e.currentTarget;
    const currentTrimmed = song.chordPro.trim();
    const isReplacingAll = el.selectionStart === 0 && el.selectionEnd === el.value.length;
    const isEmptyOrPlaceholder = currentTrimmed === '' || /^Verse 1$/i.test(currentTrimmed);
    if (isEmptyOrPlaceholder || isReplacingAll) {
      e.preventDefault();
      syncFromRaw(pasted, true);
      return;
    }
    const formatted = autoFormatSongText(pasted);
    if (formatted.converted) {
      e.preventDefault();
      const before = el.value.slice(0, el.selectionStart);
      const after = el.value.slice(el.selectionEnd);
      const merged = `${before}${before && !before.endsWith('\n') ? '\n' : ''}${formatted.chordPro}${after && !after.startsWith('\n') ? '\n' : ''}${after}`;
      setSong((prev) => ({ ...prev, chordPro: merged }));
      setSectionsState(parseTextToSections(merged));
      setNotice('Formatted pasted chords and sections automatically.');
    }
  };

  const sheet = useMemo(() => parseChordPro(activeChordPro), [activeChordPro]);
  const sections = sheet.sections.map(({ id, label, type }) => ({ id, label, type }));
  const validFlow = (flow ?? defaultFlow(sheet)).filter((id) => sections.some((s) => s.id === id));
  const set = (field: keyof typeof song) => (e: { target: { value: string } }) => setSong({ ...song, [field]: e.target.value });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    // Always normalize & auto-format on save so Google pastes and raw chords save cleanly.
    const rawToSave = editorMode === 'sections' ? serializeSections(sectionsState) : song.chordPro;
    const formatted = autoFormatSongText(rawToSave);
    const finalChordPro = formatted.chordPro || rawToSave.trim();
    const finalSheet = parseChordPro(finalChordPro);
    const finalValidFlow = (flow ?? defaultFlow(finalSheet)).filter((id) => finalSheet.sections.some((s) => s.id === id));

    const body = {
      title: song.title || formatted.meta.title || '',
      artist: song.artist || formatted.meta.artist || undefined,
      originalKey: !keyEdited && formatted.meta.key && isValidKey(formatted.meta.key) ? formatted.meta.key : song.originalKey,
      bpm: song.bpm ? Number(song.bpm) : formatted.meta.tempo,
      timeSig: song.timeSig || undefined,
      ccliNumber: song.ccliNumber || undefined,
      chordPro: finalChordPro,
      defaultFlow: finalValidFlow.length ? finalValidFlow : undefined,
    };

    try {
      const res = await api<{ song: Song }>(songId ? `${base}/songs/${songId}` : `${base}/songs`, {
        method: songId ? 'PATCH' : 'POST',
        body,
      });
      navigate(`/songs/${res.song.id}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to={songId ? `/songs/${songId}` : '/songs'} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
            <ArrowIcon dir="left" className="size-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Back</span>
          </Link>
          <h1 className="page-title mt-1">{songId ? 'Edit song' : 'Add a song'}</h1>
        </div>
        <div role="radiogroup" aria-label="Editor mode" className="glass inline-flex rounded-xl p-1">
          <button
            type="button"
            role="radio"
            aria-checked={editorMode === 'sections'}
            onClick={() => switchMode('sections')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              editorMode === 'sections' ? 'glass-strong text-accent-ink' : 'text-muted hover:text-ink'
            }`}
          >
            Song sections
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={editorMode === 'raw'}
            onClick={() => switchMode('raw')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              editorMode === 'raw' ? 'glass-strong text-accent-ink' : 'text-muted hover:text-ink'
            }`}
          >
            Paste full sheet / Raw
          </button>
        </div>
      </div>

      <div className="card grid grid-cols-2 gap-3.5 sm:grid-cols-6">
        <div className="col-span-2 sm:col-span-3">
          <label className="label" htmlFor="title">Title</label>
          <input id="title" required className="field" placeholder="e.g. Goodness of God" value={song.title} onChange={set('title')} autoComplete="off" />
        </div>
        <div className="col-span-2 sm:col-span-3">
          <label className="label" htmlFor="artist">Artist</label>
          <input id="artist" className="field" placeholder="e.g. Bethel Music" value={song.artist} onChange={set('artist')} autoComplete="off" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="key">Written in</label>
          <KeySelect
            id="key"
            value={song.originalKey}
            onChange={(originalKey) => {
              setKeyEdited(true);
              setSong({ ...song, originalKey });
            }}
          />
        </div>
        <div className="sm:col-span-1">
          <label className="label" htmlFor="bpm">BPM</label>
          <input id="bpm" type="number" inputMode="numeric" min={20} max={300} className="field" placeholder="72" value={song.bpm} onChange={set('bpm')} autoComplete="off" />
        </div>
        <div className="sm:col-span-1">
          <label className="label" htmlFor="time">Time</label>
          <input id="time" placeholder="4/4" pattern="\d{1,2}/\d{1,2}" className="field" value={song.timeSig} onChange={set('timeSig')} autoComplete="off" />
        </div>
        <div className="col-span-2 sm:col-span-2">
          <label className="label" htmlFor="ccli">CCLI #</label>
          <input id="ccli" inputMode="numeric" className="field" placeholder="Optional" value={song.ccliNumber} onChange={set('ccliNumber')} autoComplete="off" />
        </div>
      </div>

      <Toast message={notice} onClose={() => setNotice(null)} />

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {editorMode === 'sections' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="section-label">Song parts</span>
                <span className="text-xs text-muted">Paste from Google into any part — chords &amp; sections auto-format on paste or save.</span>
              </div>

              <div className="space-y-3">
                {sectionsState.map((sec, i) => (
                  <div key={sec.uid} className="card space-y-2.5 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                      <div className="w-40">
                        <Select
                          value={sec.label}
                          onChange={(label) => updateSection(i, { label })}
                          options={LABEL_OPTIONS.some((o) => o.value === sec.label) ? LABEL_OPTIONS : [{ value: sec.label, label: sec.label }, ...LABEL_OPTIONS]}
                          buttonClassName="min-h-8 py-1 text-xs font-semibold"
                        />
                      </div>
                      <span className="ml-auto flex gap-1">
                        <button type="button" className="btn-icon size-8" disabled={i === 0} onClick={() => moveSection(i, -1)} aria-label="Move part up">
                          <ArrowIcon dir="chevron-up" className="size-4" />
                        </button>
                        <button type="button" className="btn-icon size-8" disabled={i === sectionsState.length - 1} onClick={() => moveSection(i, 1)} aria-label="Move part down">
                          <ArrowIcon dir="chevron-down" className="size-4" />
                        </button>
                        {sectionsState.length > 1 && (
                          <button
                            type="button"
                            className="btn-icon size-8 text-live"
                            onClick={() => setSectionsState((prev) => prev.filter((_, j) => j !== i))}
                            aria-label="Remove part"
                          >
                            ✕
                          </button>
                        )}
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      spellCheck={false}
                      autoComplete="off"
                      className="field font-mono text-sm"
                      placeholder={i === 0 ? EXAMPLE : 'Paste lyrics or chords-above-lyrics here…'}
                      value={sec.body}
                      onChange={(e) => updateSection(i, { body: e.target.value })}
                      onPaste={(e) => onSectionPaste(i, e)}
                    />
                  </div>
                ))}
              </div>

              <div className="card flex flex-wrap items-center gap-1.5 p-3.5">
                <span className="mr-1 font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">Add part:</span>
                {SECTION_PRESETS.map((p) => (
                  <button
                    key={p.type}
                    type="button"
                    onClick={() => addSectionPart(p.type)}
                    className="btn-ghost min-h-8 rounded-xl px-3 py-1 text-xs font-semibold"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="section-label mb-0" htmlFor="chordpro">Paste full song or edit ChordPro</label>
                <button
                  type="button"
                  className="text-xs font-semibold text-accent-ink hover:underline disabled:opacity-40"
                  onClick={() => syncFromRaw(song.chordPro, true)}
                  disabled={!song.chordPro.trim()}
                >
                  Auto-format pasted sheet
                </button>
              </div>
              <textarea
                id="chordpro"
                required
                rows={18}
                spellCheck={false}
                autoComplete="off"
                className="field font-mono text-sm"
                placeholder={`Verse 1\n${EXAMPLE}\n\nChorus\n[C]Sing to the [G]Lord`}
                value={song.chordPro}
                onChange={set('chordPro')}
                onPaste={onRawPaste}
              />
              <p className="text-xs text-muted">
                Copy any chord chart or lyrics from Google and paste here — chords, section headers, and blank stanzas are formatted automatically on paste and save.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-3 lg:sticky lg:top-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="section-label">Live preview</span>
            <span className="font-mono text-[11px] text-faint">
              {sections.length} {sections.length === 1 ? 'part' : 'parts'}
            </span>
          </div>
          <div className="card min-h-[24rem] max-h-[calc(100vh-14rem)] overflow-y-auto">
            {activeChordPro.trim() ? (
              <ChordSheet chordPro={activeChordPro} originalKey={isValidKey(song.originalKey) ? song.originalKey : 'C'} mode="chords" />
            ) : (
              <div className="flex h-72 flex-col items-center justify-center text-center text-sm text-muted">
                <p className="font-medium text-ink">Live chord chart preview</p>
                <p className="mt-1 max-w-xs text-xs text-muted">Add song parts on the left or paste lyrics/chords from Google to see them formatted here.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {sections.length > 0 && (
        <div className="card space-y-2">
          <span className="section-label block">Default arrangement flow</span>
          <FlowEditor sections={sections} flow={validFlow} defaultFlow={defaultFlow(sheet)} onChange={setFlow} />
        </div>
      )}

      <ErrorText error={error} />
      <div className="flex gap-2">
        <button className="btn" disabled={busy}>
          {busy ? 'Saving…' : 'Save song'}
        </button>
        {songId && (
          <span className="ml-auto">
            <ConfirmButton
              title={`Delete "${song.title}" from the library?`}
              confirmLabel="Delete"
              onConfirm={() => api(`${base}/songs/${songId}`, { method: 'DELETE' }).then(() => navigate('/songs'), (e: Error) => setError(e.message))}
            >
              Delete song
            </ConfirmButton>
          </span>
        )}
      </div>
    </form>
  );
}
