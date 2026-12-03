import { noteIndex } from './notes';

export interface Key {
  root: string;
  minor: boolean;
}

const KEY_RE = /^([A-G])([#b]?)(m|min|minor)?$/;

/** Keys most bands play in, spelled the way chord charts usually spell them. */
export const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
export const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'] as const;

const FLAT_MAJOR_ROOTS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);
const FLAT_MINOR_ROOTS = new Set(['D', 'G', 'C', 'F', 'Bb', 'Eb', 'Ab']);

export function isValidKey(key: string): boolean {
  const m = key.trim().match(KEY_RE);
  if (!m) return false;
  try {
    noteIndex(`${m[1]}${m[2]}`);
    return true;
  } catch {
    return false;
  }
}

/** Parse "G", "Bb", "F#m" or "Em" into a root and a minor flag. */
export function parseKey(key: string): Key {
  const m = key.trim().match(KEY_RE);
  if (!m) throw new Error(`Invalid key: ${key}`);
  const root = `${m[1]}${m[2]}`;
  noteIndex(root);
  return { root, minor: Boolean(m[3]) };
}

export function formatKey(key: Key): string {
  return `${key.root}${key.minor ? 'm' : ''}`;
}

function toKey(key: string | Key): Key {
  return typeof key === 'string' ? parseKey(key) : key;
}

/** Whether chords in this key are normally spelled with flats (F, Bb, Dm…) rather than sharps. */
export function keyPrefersFlats(key: string | Key): boolean {
  const k = toKey(key);
  if (k.root.endsWith('b')) return true;
  if (k.root.endsWith('#')) return false;
  return k.minor ? FLAT_MINOR_ROOTS.has(k.root) : FLAT_MAJOR_ROOTS.has(k.root);
}

/** Shortest move between two keys' roots, from -5 to +6 semitones. */
export function semitonesBetween(from: string | Key, to: string | Key): number {
  const diff = (noteIndex(toKey(to).root) - noteIndex(toKey(from).root) + 12) % 12;
  return diff > 6 ? diff - 12 : diff;
}

/** Move a key up or down, spelled the usual way ("G" + 3 = "Bb", "Em" + 2 = "F#m"). */
export function transposeKey(key: string | Key, semitones: number): string {
  const k = toKey(key);
  const index = (((noteIndex(k.root) + semitones) % 12) + 12) % 12;
  return (k.minor ? MINOR_KEYS : MAJOR_KEYS)[index] as string;
}
