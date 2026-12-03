import { isValidKey, MAJOR_KEYS } from '../music/keys';
import { parseChord } from '../music/chords';
import { noteIndex } from '../music/notes';
import { SECTION_HEADER_RE, sectionTypeFromWord } from './parse';
import { SECTION_INFO, type ChordSheet, type Line } from './types';

// Tokens that appear on chord lines but aren't chords: bar lines, repeat marks, "N.C.".
const DECORATION_RE = /^(?:\|+|x\d+|\(?\d+x\)?|N\.?C\.?|-+|\/+|%)$/i;

function stripParens(token: string): string {
  return token.replace(/^\(+/, '').replace(/\)+$/, '');
}

/** True when every token on the line is a chord (or a bar line / repeat mark) and there's at least one chord. */
export function isChordLine(line: string): boolean {
  const cleaned = line.replace(/\u00a0/g, ' ').replace(/\[\/?ch\]/gi, '');
  const tokens = cleaned.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  let chords = 0;
  for (const token of tokens) {
    if (parseChord(stripParens(token))) chords++;
    else if (!DECORATION_RE.test(token)) return false;
  }
  return chords > 0;
}

/** Put the chords of a chords-above line into the lyric line below it, at the same columns. */
export function mergeChordAndLyricLines(chordLine: string, lyricLine: string): string {
  const cleanedChordLine = chordLine.replace(/\u00a0/g, ' ').replace(/\t/g, '    ').replace(/\[\/?ch\]/gi, '');
  const cleanedLyricLine = lyricLine.replace(/\u00a0/g, ' ').replace(/\t/g, '    ');
  const placements: { column: number; chord: string }[] = [];
  for (const match of cleanedChordLine.matchAll(/\S+/g)) {
    const chord = stripParens(match[0]);
    if (parseChord(chord)) placements.push({ column: match.index ?? 0, chord });
  }
  let lyric = cleanedLyricLine.trimEnd();
  // Insert from the right so earlier columns stay valid.
  for (const { column, chord } of placements.reverse()) {
    if (lyric.length < column) lyric = lyric.padEnd(column, ' ');
    lyric = `${lyric.slice(0, column)}[${chord}]${lyric.slice(column)}`;
  }
  return lyric;
}

/**
 * Convert a chords-above-lyrics sheet (the Ultimate Guitar / printed chord sheet style) into ChordPro.
 * Section headers ("Verse 1", "Chorus:") are kept as they are; the parser understands them.
 */
export function chordsOverLyricsToChordPro(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').replace(/\[\/?ch\]/gi, '');
    if (isChordLine(line)) {
      let nextIdx = i + 1;
      // Google Docs / HTML copies often insert a single blank line between a chord line and its lyric line.
      if (lines[nextIdx]?.trim() === '' && lines[nextIdx + 1] !== undefined && lines[nextIdx + 1]!.trim() !== '') {
        nextIdx = i + 2;
      }
      const next = lines[nextIdx];
      const nextIsLyric =
        next !== undefined && next.trim() !== '' && !isChordLine(next) && !SECTION_HEADER_RE.test(next.trim());
      if (nextIsLyric) {
        out.push(mergeChordAndLyricLines(line, next));
        i = nextIdx;
      } else {
        const chords = line.trim().split(/\s+/).map(stripParens).filter((token) => parseChord(token));
        out.push(chords.map((chord) => `[${chord}]`).join(' '));
      }
    } else {
      out.push(line.trimEnd());
    }
  }
  return out.join('\n').trim() + '\n';
}

function canonicalSectionHeader(line: string): string | null {
  const trimmed = line.trim().replace(/^[*_]+|[*_]+$/g, '').trim();
  const match = trimmed.match(SECTION_HEADER_RE);
  if (!match) return null;
  const word = match[1] ?? '';
  // Single-letter abbreviations ("V", "C", "B") only count as headers when explicitly numbered or punctuated (e.g. "V1", "C:").
  if (word.length === 1 && !match[2] && !/[:\]\)]/.test(trimmed)) return null;
  const type = sectionTypeFromWord(word);
  const label = SECTION_INFO[type].label;
  return match[2] ? `${label} ${match[2]}` : label;
}

export interface AutoFormatResult {
  chordPro: string;
  meta: {
    title?: string;
    artist?: string;
    key?: string;
    tempo?: number;
  };
  converted: boolean;
}

/**
 * Clean up pasted song text from Google / Ultimate Guitar / SongSelect / plain lyric pages:
 * extracts metadata lines, normalizes messy section headers, merges chords-above-lyrics,
 * and splits plain unlabelled stanzas into Verse 1, Verse 2, etc.
 */
export function autoFormatSongText(rawText: string): AutoFormatResult {
  const normalized = rawText
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\t/g, '    ')
    .replace(/\[\/?ch\]/gi, '')
    .replace(/<\/?(?:b|strong|i|em|p|div|span)[^>]*>/gi, '');

  const meta: AutoFormatResult['meta'] = {};
  const bodyLines: string[] = [];
  let inHeaderMeta = true;

  for (const rawLine of normalized.split('\n')) {
    const trimmed = rawLine.trim();
    if (inHeaderMeta && trimmed !== '') {
      const titleM = trimmed.match(/^(?:title|song)\s*:\s*(.+)$/i);
      const artistM = trimmed.match(/^(?:artist|by|author|writer)\s*:\s*(.+)$/i);
      const keyM = trimmed.match(/^(?:key|original key)\s*:\s*([A-G][#b]?m?)\b/i);
      const bpmM = trimmed.match(/^(?:tempo|bpm)\s*:\s*(\d{2,3})\b/i);
      if (titleM?.[1]) {
        meta.title = titleM[1].trim();
        continue;
      }
      if (artistM?.[1]) {
        meta.artist = artistM[1].trim();
        continue;
      }
      if (keyM?.[1] && isValidKey(keyM[1])) {
        meta.key = keyM[1];
        continue;
      }
      if (bpmM?.[1]) {
        meta.tempo = Number.parseInt(bpmM[1], 10);
        continue;
      }
      if (/^capo\s*:?\s*\d+/i.test(trimmed)) continue;
      inHeaderMeta = false;
    }

    const header = canonicalSectionHeader(rawLine);
    if (header) {
      if (bodyLines.length > 0 && bodyLines.at(-1) !== '') bodyLines.push('');
      bodyLines.push(header);
      continue;
    }
    bodyLines.push(rawLine.trimEnd());
  }

  let text = bodyLines.join('\n').trim();
  if (!text) return { chordPro: '', meta, converted: false };

  const hasChordLines = text.split('\n').some(isChordLine);
  if (hasChordLines) {
    text = chordsOverLyricsToChordPro(text).trim();
  }

  const hasHeaders = text
    .split('\n')
    .some((l) => Boolean(canonicalSectionHeader(l)) || /^\{\s*(?:start_of_|so[vcb])/i.test(l.trim()));

  // If pasted plain lyrics from Google have multiple stanzas with no headers, auto-label them Verse 1, Verse 2...
  if (!hasHeaders) {
    const stanzas = text
      .split(/\n\s*\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (stanzas.length > 1) {
      text = stanzas.map((stanza, idx) => `Verse ${idx + 1}\n${stanza}`).join('\n\n');
    }
  }

  const chordPro = text.replace(/\n{3,}/g, '\n\n').trim();
  if (!meta.key) {
    const detected = detectKeyFromChordPro(chordPro);
    if (detected) meta.key = detected;
  }
  return {
    chordPro,
    meta,
    converted: chordPro !== rawText.trim(),
  };
}

/** Infer the most likely major key from inline [Chord] tokens in a ChordPro sheet. */
export function detectKeyFromChordPro(chordPro: string): string | undefined {
  const chords: { idx: number; minor: boolean }[] = [];
  for (const m of chordPro.matchAll(/\[([^\]]+)\]/g)) {
    const parsed = parseChord((m[1] ?? '').trim());
    if (!parsed) continue;
    try {
      const idx = noteIndex(parsed.root);
      const minor = /^m(?!aj)/i.test(parsed.suffix);
      chords.push({ idx, minor });
    } catch {
      // ignore unrecognized root
    }
  }
  if (chords.length === 0) return undefined;

  let bestKey: string | undefined;
  let bestScore = -1;
  const first = chords[0]!;
  const last = chords.at(-1)!;

  for (const candidate of MAJOR_KEYS) {
    const rootIdx = noteIndex(candidate);
    let score = 0;
    for (const c of chords) {
      const interval = (c.idx - rootIdx + 12) % 12;
      if (!c.minor && (interval === 0 || interval === 5 || interval === 7)) score += interval === 0 ? 3 : 2;
      else if (c.minor && (interval === 2 || interval === 4 || interval === 9)) score += 1.5;
    }
    if (!first.minor && first.idx === rootIdx) score += 2.5;
    if (!last.minor && last.idx === rootIdx) score += 2;
    if (score > bestScore) {
      bestScore = score;
      bestKey = candidate;
    }
  }
  return bestKey;
}

function lineToChordPro(line: Line): string {
  if (line.kind === 'comment') return `{comment: ${line.text}}`;
  return line.segments.map((s) => (s.chord !== undefined ? `[${s.chord}]${s.lyric}` : s.lyric)).join('');
}

/** Write a parsed sheet back out as ChordPro text. */
export function toChordPro(sheet: ChordSheet): string {
  const out: string[] = [];
  const { meta } = sheet;
  if (meta.title) out.push(`{title: ${meta.title}}`);
  if (meta.artist) out.push(`{artist: ${meta.artist}}`);
  if (meta.key) out.push(`{key: ${meta.key}}`);
  if (meta.tempo !== undefined) out.push(`{tempo: ${meta.tempo}}`);
  if (meta.time) out.push(`{time: ${meta.time}}`);
  if (meta.ccli) out.push(`{ccli: ${meta.ccli}}`);
  for (const section of sheet.sections) {
    if (out.length > 0) out.push('');
    const tag = section.type.replace('-', '');
    out.push(`{start_of_${tag}: ${section.label}}`);
    for (const line of section.lines) out.push(lineToChordPro(line));
    out.push(`{end_of_${tag}}`);
  }
  return out.join('\n') + '\n';
}
