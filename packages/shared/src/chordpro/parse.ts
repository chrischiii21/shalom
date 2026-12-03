import { SECTION_INFO, type ChordSheet, type Line, type Section, type SectionType, type Segment } from './types';

const DIRECTIVE_RE = /^\{\s*([a-zA-Z_-]+)\s*(?::\s*(.*?))?\s*\}$/;
const INLINE_CHORD_RE = /\[([^\]]+)\]/g;

/**
 * Plain section headers people type or paste: "Verse 1", "Chorus:", "[Bridge]", "PRE-CHORUS 2".
 * Group 1 = the section word, group 2 = an optional number.
 */
export const SECTION_HEADER_RE =
  /^[[\(*_]*(verse|pre[\s-]?chorus|chorus|refrain|bridge|intro|outro|ending|coda|tag|instrumental|interlude|v|c|b)\s*(\d+)?\s*:?[\]\)*_]*\s*:?\s*$/i;

/** Map a section word ("chorus", "Refrain", "sov") to a section type. */
export function sectionTypeFromWord(word: string): SectionType {
  const w = word.toLowerCase().replace(/[\s_]/g, '-');
  if (w === 'verse' || w === 'v') return 'verse';
  if (w === 'chorus' || w === 'refrain' || w === 'c') return 'chorus';
  if (w.startsWith('pre')) return 'pre-chorus';
  if (w === 'bridge' || w === 'b') return 'bridge';
  if (w === 'intro') return 'intro';
  if (w === 'outro' || w === 'ending' || w === 'coda') return 'outro';
  if (w === 'tag') return 'tag';
  if (w === 'instrumental' || w === 'interlude') return 'instrumental';
  return 'other';
}

const START_ABBREVIATIONS: Record<string, SectionType> = { sov: 'verse', soc: 'chorus', sob: 'bridge' };
const END_ABBREVIATIONS = new Set(['eov', 'eoc', 'eob']);

/** Split one ChordPro lyric line ("Amazing [G7]grace") into chord + lyric segments. */
export function parseLyricLine(line: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  let chord: string | undefined;
  for (const match of line.matchAll(INLINE_CHORD_RE)) {
    const index = match.index ?? 0;
    const lyric = line.slice(last, index);
    if (chord !== undefined || lyric.length > 0) segments.push(chord !== undefined ? { chord, lyric } : { lyric });
    chord = (match[1] ?? '').trim();
    last = index + match[0].length;
  }
  const tail = line.slice(last);
  if (chord !== undefined || tail.length > 0) segments.push(chord !== undefined ? { chord, lyric: tail } : { lyric: tail });
  return segments;
}

/**
 * Parse a ChordPro song. Supports the common directives ({title}, {artist}, {key}, {tempo}, {time}, {ccli},
 * {comment}, {start_of_verse}/{sov}, {start_of_chorus}/{soc}, {start_of_bridge}/{sob}, any {start_of_x})
 * and plain headers like "Verse 1" or "Chorus:". Lyrics before any header become Verse 1.
 */
export function parseChordPro(text: string): ChordSheet {
  const sheet: ChordSheet = { meta: {}, sections: [] };
  const counters: Partial<Record<SectionType, number>> = {};
  let current: Section | null = null;

  const startSection = (type: SectionType, label?: string, number?: number): Section => {
    const n = (counters[type] ?? 0) + 1;
    counters[type] = n;
    const info = SECTION_INFO[type];
    const defaultLabel =
      number !== undefined
        ? `${info.label} ${number}`
        : type === 'verse' || n > 1
          ? `${info.label} ${n}`
          : info.label;
    const section: Section = {
      id: `${info.idPrefix}${n}`,
      label: label?.trim() || defaultLabel,
      type,
      lines: [],
    };
    sheet.sections.push(section);
    return section;
  };

  const push = (line: Line) => {
    if (!current) current = startSection('verse');
    current.lines.push(line);
  };

  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (trimmed === '') continue;

    const directive = trimmed.match(DIRECTIVE_RE);
    if (directive) {
      const name = (directive[1] ?? '').toLowerCase();
      const value = (directive[2] ?? '').trim();
      if (name === 'title' || name === 't') sheet.meta.title = value;
      else if (name === 'artist' || name === 'subtitle' || name === 'st') sheet.meta.artist = value;
      else if (name === 'key') sheet.meta.key = value;
      else if (name === 'tempo') {
        const tempo = Number.parseInt(value, 10);
        if (!Number.isNaN(tempo)) sheet.meta.tempo = tempo;
      } else if (name === 'time') sheet.meta.time = value;
      else if (name === 'ccli') sheet.meta.ccli = value;
      else if (name === 'comment' || name === 'c' || name === 'ci' || name === 'comment_italic') {
        push({ kind: 'comment', text: value });
      } else if (START_ABBREVIATIONS[name]) {
        current = startSection(START_ABBREVIATIONS[name] as SectionType, value);
      } else if (name.startsWith('start_of_')) {
        current = startSection(sectionTypeFromWord(name.slice('start_of_'.length)), value);
      } else if (name.startsWith('end_of_') || END_ABBREVIATIONS.has(name)) {
        current = null;
      }
      continue;
    }

    const header = trimmed.match(SECTION_HEADER_RE);
    if (header) {
      const type = sectionTypeFromWord(header[1] ?? '');
      const number = header[2] ? Number.parseInt(header[2], 10) : undefined;
      current = startSection(type, undefined, number);
      continue;
    }

    push({ kind: 'lyrics', segments: parseLyricLine(line) });
  }

  return sheet;
}

/** Section ids in written order: the default song flow. */
export function defaultFlow(sheet: ChordSheet): string[] {
  return sheet.sections.map((section) => section.id);
}
