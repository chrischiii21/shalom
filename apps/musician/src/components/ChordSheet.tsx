import {
  applyFlow,
  parseChordPro,
  suggestCapo,
  toNumbersSheet,
  toPlainLyrics,
  transposeSheetToKey,
  type Line,
} from '@setflow/shared';
import { useMemo, useState } from 'react';

export type ViewMode = 'chords' | 'numbers' | 'lyrics';
const VIEW_KEY = 'setflow.view';

/** The musician's preferred view, remembered on this phone. */
export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(() => (localStorage.getItem(VIEW_KEY) as ViewMode) || 'chords');
  return [
    mode,
    (next) => {
      localStorage.setItem(VIEW_KEY, next);
      setMode(next);
    },
  ];
}

export function ViewSwitch({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const options: [ViewMode, string][] = [
    ['chords', 'Chords'],
    ['numbers', 'Numbers'],
    ['lyrics', 'Lyrics'],
  ];
  return (
    <div role="radiogroup" aria-label="View" className="glass inline-flex rounded-xl p-1 text-sm font-semibold">
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          onClick={() => onChange(value)}
          className={`min-h-8 rounded-lg px-3.5 text-xs font-semibold transition sm:text-sm ${
            mode === value ? 'glass-strong text-accent-ink' : 'text-muted hover:text-ink'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function ChordLine({ line }: { line: Line }) {
  if (line.kind === 'comment') return <p className="my-1.5 text-sm text-muted italic">{line.text}</p>;
  const hasChords = line.segments.some((s) => s.chord !== undefined);
  return (
    <div className="leading-snug text-ink">
      {line.segments.map((segment, i) => (
        <span key={i} className="seg">
          {hasChords && <span className="seg-chord">{segment.chord ?? ''}</span>}
          <span>{segment.lyric || '\u00a0'}</span>
        </span>
      ))}
    </div>
  );
}

interface ChordSheetProps {
  chordPro: string;
  originalKey: string;
  /** The key to play in. Defaults to the original key. */
  playKey?: string;
  /** Section ids in sung order. Defaults to written order. */
  flow?: string[];
  mode: ViewMode;
  /** Render sections in a 2-column printed sheet layout on wider screens. */
  columns?: boolean;
}

export function ChordSheet({ chordPro, originalKey, playKey = originalKey, flow, mode, columns = false }: ChordSheetProps) {
  const sheet = useMemo(() => parseChordPro(chordPro), [chordPro]);
  const order = flow?.length ? flow : sheet.sections.map((s) => s.id);

  if (mode === 'lyrics') {
    const sections = applyFlow(toPlainLyrics(sheet), order);
    const useCols = columns && sections.length >= 2;
    return (
      <div className={`text-lg leading-relaxed text-ink ${useCols ? 'md:columns-2 md:gap-8 [&>section]:mb-6 [&>section]:break-inside-avoid' : 'space-y-5'}`}>
        {sections.map((section, i) => (
          <section key={i}>
            <h3 className="mb-1.5 inline-block rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
              {section.label}
            </h3>
            {section.lines.map((line, j) => (
              <p key={j}>{line}</p>
            ))}
          </section>
        ))}
      </div>
    );
  }

  const shown = mode === 'numbers' ? toNumbersSheet(sheet, originalKey) : transposeSheetToKey(sheet, originalKey, playKey);
  const capo = mode === 'chords' ? suggestCapo(playKey).filter((c) => c.capo > 0)[0] : undefined;
  const sections = applyFlow(shown.sections, order);
  const useCols = columns && sections.length >= 2;

  return (
    <div className="space-y-5 overflow-x-auto text-[17px]">
      {capo && (
        <p className="chip bg-accent-soft text-accent-ink">
          Guitar: capo {capo.capo}, play {capo.shapeKey} shapes
        </p>
      )}
      <div className={useCols ? 'md:columns-2 md:gap-8 [&>section]:mb-6 [&>section]:break-inside-avoid' : 'space-y-5'}>
        {sections.map((section, i) => (
          <section key={i}>
            <h3 className="mb-1.5 inline-block rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
              {section.label}
            </h3>
            {section.lines.map((line, j) => (
              <ChordLine key={j} line={line} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
