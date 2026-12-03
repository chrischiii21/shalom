import { chordToNumber, transposeChord } from '../music/chords';
import { keyPrefersFlats, semitonesBetween } from '../music/keys';
import type { ChordSheet, Line, LyricSection, Section, Slide } from './types';

function mapChords(sheet: ChordSheet, fn: (chord: string) => string): ChordSheet {
  const mapLine = (line: Line): Line =>
    line.kind === 'comment'
      ? line
      : {
          kind: 'lyrics',
          segments: line.segments.map((s) => (s.chord !== undefined ? { ...s, chord: fn(s.chord) } : { ...s })),
        };
  return {
    meta: { ...sheet.meta },
    sections: sheet.sections.map((section) => ({ ...section, lines: section.lines.map(mapLine) })),
  };
}

/** Move every chord by a number of semitones. Returns a new sheet. */
export function transposeSheet(sheet: ChordSheet, semitones: number, preferFlats = false): ChordSheet {
  return mapChords(sheet, (chord) => transposeChord(chord, semitones, preferFlats));
}

/** Transpose from the song's written key to the key chosen for the lineup, spelling chords for the new key. */
export function transposeSheetToKey(sheet: ChordSheet, fromKey: string, toKey: string): ChordSheet {
  const result = transposeSheet(sheet, semitonesBetween(fromKey, toKey), keyPrefersFlats(toKey));
  result.meta.key = toKey;
  return result;
}

/** Replace chords with Nashville numbers relative to the given key. */
export function toNumbersSheet(sheet: ChordSheet, key: string): ChordSheet {
  return mapChords(sheet, (chord) => chordToNumber(chord, key));
}

function lineText(line: Line): string | null {
  if (line.kind === 'comment') return null;
  const text = line.segments.map((s) => s.lyric).join('').replace(/\s+/g, ' ').trim();
  return text === '' ? null : text;
}

/** Lyrics only: no chords, no comments, no chord-only lines. For singers and the projector. */
export function toPlainLyrics(sheet: ChordSheet): LyricSection[] {
  return sheet.sections.map((section) => ({
    id: section.id,
    label: section.label,
    type: section.type,
    lines: section.lines.map(lineText).filter((text): text is string => text !== null),
  }));
}

/** Put sections in the order of a flow like ["v1", "c1", "v2", "c1", "b1", "c1"]. Unknown ids are skipped. */
export function applyFlow<T extends Pick<Section, 'id'>>(sections: T[], flow: string[]): T[] {
  const byId = new Map(sections.map((section) => [section.id, section]));
  return flow.map((id) => byId.get(id)).filter((section): section is T => section !== undefined);
}

export interface SlideOptions {
  /** Lyric lines per projector slide. Default 2. */
  linesPerSlide?: number;
}

/** Projector slides in flow order, splitting each section into slides of a few lines. Instrumentals get no slide. */
export function buildSlides(sheet: ChordSheet, flow: string[], options: SlideOptions = {}): Slide[] {
  const perSlide = Math.max(1, options.linesPerSlide ?? 2);
  const slides: Slide[] = [];
  for (const section of applyFlow(toPlainLyrics(sheet), flow)) {
    for (let i = 0; i < section.lines.length; i += perSlide) {
      slides.push({ sectionId: section.id, label: section.label, lines: section.lines.slice(i, i + perSlide) });
    }
  }
  return slides;
}
