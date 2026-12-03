import { describe, expect, it } from 'vitest';
import {
  capoOptions,
  chordToNumber,
  hasAnyRole,
  isValidKey,
  keyPrefersFlats,
  parseChord,
  semitonesBetween,
  suggestCapo,
  transposeChord,
  transposeKey,
} from '../src';

describe('parseChord', () => {
  it('parses roots, suffixes and slash chords', () => {
    expect(parseChord('G')).toEqual({ root: 'G', suffix: '' });
    expect(parseChord('F#m7')).toEqual({ root: 'F#', suffix: 'm7' });
    expect(parseChord('Bbmaj7')).toEqual({ root: 'Bb', suffix: 'maj7' });
    expect(parseChord('Asus4')).toEqual({ root: 'A', suffix: 'sus4' });
    expect(parseChord('D/F#')).toEqual({ root: 'D', suffix: '', bass: 'F#' });
    expect(parseChord('C6/9')).toEqual({ root: 'C', suffix: '6/9' });
  });

  it('rejects ordinary words', () => {
    for (const word of ['Amazing', 'And', 'Grace', 'Bad', 'Hallelujah', 'Ginoo']) {
      expect(parseChord(word)).toBeNull();
    }
  });
});

describe('keys', () => {
  it('validates keys', () => {
    expect(isValidKey('G')).toBe(true);
    expect(isValidKey('Bb')).toBe(true);
    expect(isValidKey('F#m')).toBe(true);
    expect(isValidKey('H')).toBe(false);
    expect(isValidKey('Gmaj')).toBe(false);
  });

  it('knows which keys are spelled with flats', () => {
    expect(keyPrefersFlats('F')).toBe(true);
    expect(keyPrefersFlats('Bb')).toBe(true);
    expect(keyPrefersFlats('Dm')).toBe(true);
    expect(keyPrefersFlats('G')).toBe(false);
    expect(keyPrefersFlats('Em')).toBe(false);
  });

  it('takes the shortest move between keys', () => {
    expect(semitonesBetween('G', 'A')).toBe(2);
    expect(semitonesBetween('G', 'E')).toBe(-3);
    expect(semitonesBetween('C', 'F#')).toBe(6);
  });

  it('transposes keys with the usual spelling', () => {
    expect(transposeKey('G', 3)).toBe('Bb');
    expect(transposeKey('Em', 2)).toBe('F#m');
    expect(transposeKey('C', -1)).toBe('B');
  });
});

describe('transposeChord', () => {
  it('moves root and bass, keeping the suffix', () => {
    expect(transposeChord('G', 2)).toBe('A');
    expect(transposeChord('Em7', 2)).toBe('F#m7');
    expect(transposeChord('D/F#', 2)).toBe('E/G#');
    expect(transposeChord('C', 3, true)).toBe('Eb');
    expect(transposeChord('C', 3, false)).toBe('D#');
  });

  it('leaves non-chords alone', () => {
    expect(transposeChord('N.C.', 2)).toBe('N.C.');
  });
});

describe('chordToNumber', () => {
  it('gives Nashville numbers relative to the key', () => {
    expect(chordToNumber('G', 'G')).toBe('1');
    expect(chordToNumber('C', 'G')).toBe('4');
    expect(chordToNumber('Em', 'G')).toBe('6m');
    expect(chordToNumber('D/F#', 'G')).toBe('5/7');
    expect(chordToNumber('F', 'G')).toBe('b7');
  });
});

describe('capo', () => {
  it('lists the shapes for each capo position', () => {
    expect(capoOptions('A', 2)).toEqual([
      { capo: 0, shapeKey: 'A' },
      { capo: 1, shapeKey: 'Ab' },
      { capo: 2, shapeKey: 'G' },
    ]);
  });

  it('suggests open-chord shapes', () => {
    expect(suggestCapo('Bb').map((o) => `${o.capo}:${o.shapeKey}`)).toEqual(['1:A', '3:G', '6:E']);
  });
});

describe('roles', () => {
  it('lets admins through every check', () => {
    expect(hasAnyRole(['admin'], ['leader'])).toBe(true);
    expect(hasAnyRole(['musician'], ['leader'])).toBe(false);
    expect(hasAnyRole(['musician', 'leader'], ['leader'])).toBe(true);
  });
});
