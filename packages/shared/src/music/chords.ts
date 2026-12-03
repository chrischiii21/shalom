import { isNote, noteIndex, noteName } from './notes';
import { parseKey, type Key } from './keys';

export interface Chord {
  root: string;
  /** Everything after the root, before any bass note: "m7", "sus4", "add9", "". */
  suffix: string;
  /** Bass note of a slash chord, e.g. "F#" in "D/F#". */
  bass?: string;
}

const ROOT_RE = /^[A-G][#b]?/;
const BASS_RE = /\/([A-G][#b]?)$/;
// Accepts the suffixes chord charts use (m, 7, maj7, sus4, add9, dim, aug, m7b5, 6/9…), rejects ordinary words.
const SUFFIX_RE = /^(?:maj|min|m|M|dim|aug|sus|add|no|alt|omit|[0-9]|[#b+\-°øΔ()/])*$/;

/** Parse a chord symbol, or return null when the text isn't a chord (e.g. a lyric word). */
export function parseChord(text: string): Chord | null {
  const trimmed = text.trim();
  const rootMatch = trimmed.match(ROOT_RE);
  if (!rootMatch) return null;
  const root = rootMatch[0];
  if (!isNote(root)) return null;

  let rest = trimmed.slice(root.length);
  let bass: string | undefined;
  const bassMatch = rest.match(BASS_RE);
  if (bassMatch) {
    bass = bassMatch[1];
    rest = rest.slice(0, rest.length - bassMatch[0].length);
  }
  if (!SUFFIX_RE.test(rest)) return null;
  return bass ? { root, suffix: rest, bass } : { root, suffix: rest };
}

export function isChord(text: string): boolean {
  return parseChord(text) !== null;
}

export function formatChord(chord: Chord): string {
  return `${chord.root}${chord.suffix}${chord.bass ? `/${chord.bass}` : ''}`;
}

/** Move one chord by a number of semitones. Text that isn't a chord comes back unchanged. */
export function transposeChord(text: string, semitones: number, preferFlats = false): string {
  const chord = parseChord(text);
  if (!chord) return text;
  const move = (note: string) => noteName(noteIndex(note) + semitones, preferFlats);
  return formatChord({
    root: move(chord.root),
    suffix: chord.suffix,
    bass: chord.bass ? move(chord.bass) : undefined,
  });
}

const DEGREES: Record<number, string> = {
  0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4', 6: '#4', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7',
};

/**
 * Nashville number for a chord in a key: in G, "Em" → "6m", "D/F#" → "5/7", "C" → "4".
 * Numbers count from the key's tonic, so they stay the same in every key.
 */
export function chordToNumber(text: string, key: string | Key): string {
  const chord = parseChord(text);
  if (!chord) return text;
  const tonic = noteIndex(typeof key === 'string' ? parseKey(key).root : key.root);
  const degree = (note: string) => DEGREES[(noteIndex(note) - tonic + 12) % 12] as string;
  return `${degree(chord.root)}${chord.suffix}${chord.bass ? `/${degree(chord.bass)}` : ''}`;
}
