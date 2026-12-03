import { describe, expect, it } from 'vitest';
import { buildVerseSlides, findBook, formatRef, parseRef, searchText, type BibleData } from '../src';

// A tiny fake "Bible": John is book 42 (0-based). Text is placeholder, not real scripture.
function fakeBible(translation: BibleData['translation'], prefix: string): BibleData {
  const books = Array.from({ length: 66 }, (_, i) => ({ name: `Book ${i}`, chapters: [] as string[][] }));
  books[42] = { name: 'John', chapters: [[], [], Array.from({ length: 20 }, (_, v) => `${prefix} 3:${v + 1}`)] };
  return { translation, books };
}

describe('findBook', () => {
  it('knows English, Cebuano and Tagalog names', () => {
    expect(findBook('John')).toBe(42);
    expect(findBook('Juan')).toBe(42);
    expect(findBook('Roma')).toBe(44);
    expect(findBook('Mga Taga-Roma')).toBe(44);
    expect(findBook('Mga Salmo')).toBe(18);
    expect(findBook('Awit')).toBe(18);
    expect(findBook('Pinadayag')).toBe(65);
    expect(findBook('Apocalipsis')).toBe(65);
    expect(findBook('Ang Bugna')).toBe(65);
    expect(findBook('Jacobo')).toBe(58);
    expect(findBook('I Kang Timoteo')).toBe(53);
  });

  it('takes abbreviations and numbered books', () => {
    expect(findBook('Jn')).toBe(42);
    expect(findBook('1 Juan')).toBe(61);
    expect(findBook('1 Cor')).toBe(45);
    expect(findBook('II Timothy')).toBe(54);
    expect(findBook('Gen')).toBe(0);
    expect(findBook('Phil')).toBe(49);
    expect(findBook('Zzz')).toBeNull();
    expect(findBook('1')).toBeNull();
  });
});

describe('parseRef', () => {
  it('parses verses, ranges and lists', () => {
    expect(parseRef('Juan 3:16')).toEqual({ book: 42, chapter: 3, verses: [{ from: 16, to: 16 }] });
    expect(parseRef('Roma 8:28-30')).toEqual({ book: 44, chapter: 8, verses: [{ from: 28, to: 30 }] });
    expect(parseRef('1 Cor 13:4-7, 13')?.verses).toEqual([{ from: 4, to: 7 }, { from: 13, to: 13 }]);
    expect(parseRef('Salmo 119')).toEqual({ book: 18, chapter: 119, verses: [] });
  });

  it('rejects things that are not references', () => {
    expect(parseRef('hello')).toBeNull();
    expect(parseRef('Juan 3:16-10')).toBeNull();
    expect(parseRef('Nowhere 3:16')).toBeNull();
  });

  it('formats in each language', () => {
    const ref = parseRef('John 3:16-18')!;
    expect(formatRef(ref)).toBe('John 3:16-18');
    expect(formatRef(parseRef('Rom 8:28')!, 'ceb')).toBe('Mga Taga-Roma 8:28');
  });
});

describe('buildVerseSlides', () => {
  it('makes one slide per verse with translations side by side', () => {
    const slides = buildVerseSlides(parseRef('Juan 3:16-17')!, [fakeBible('ceb1917', 'CEB'), fakeBible('kjv', 'KJV')]);
    expect(slides).toHaveLength(2);
    expect(slides[0]).toEqual({
      ref: 'Juan 3:16',
      texts: [
        { translation: 'ceb1917', ref: 'Juan 3:16', text: 'CEB 3:16' },
        { translation: 'kjv', ref: 'John 3:16', text: 'KJV 3:16' },
      ],
    });
  });

  it('skips verses a chapter does not have', () => {
    expect(buildVerseSlides(parseRef('John 3:19-25')!, [fakeBible('kjv', 'KJV')])).toHaveLength(2);
  });
});

describe('searchText', () => {
  it('finds verses containing every word', () => {
    const hits = searchText(fakeBible('kjv', 'KJV'), 'kjv 3:16');
    expect(hits.map((h) => formatRef(h.ref))).toEqual(['John 3:16']);
  });
});

describe('verseOfTheDay', () => {
  it('parses every memory verse and changes daily', async () => {
    const { MEMORY_VERSES, verseOfTheDay } = await import('../src');
    for (const ref of MEMORY_VERSES) expect(parseRef(ref)?.verses.length, ref).toBeGreaterThan(0);
    const a = verseOfTheDay(new Date(2026, 11, 6));
    expect(verseOfTheDay(new Date(2026, 11, 6))).toEqual(a);
    expect(verseOfTheDay(new Date(2026, 11, 7))).not.toEqual(a);
  });
});
