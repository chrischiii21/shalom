export const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_INDEX: Record<string, number> = { Cb: 11, 'B#': 0, Fb: 4, 'E#': 5 };
SHARP_NOTES.forEach((note, i) => (NOTE_INDEX[note] = i));
FLAT_NOTES.forEach((note, i) => (NOTE_INDEX[note] = i));

/** Pitch class (0 = C … 11 = B) of a note name like "F#" or "Bb". */
export function noteIndex(note: string): number {
  const index = NOTE_INDEX[note];
  if (index === undefined) throw new Error(`Unknown note: ${note}`);
  return index;
}

export function isNote(note: string): boolean {
  return note in NOTE_INDEX;
}

/** Note name for a pitch class, spelled with flats or sharps. */
export function noteName(index: number, preferFlats: boolean): string {
  const i = ((index % 12) + 12) % 12;
  return (preferFlats ? FLAT_NOTES : SHARP_NOTES)[i] as string;
}
