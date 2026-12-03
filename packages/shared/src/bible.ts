/**
 * Bible references and passages, shared by the pastor portal (verse slides) and the console (quick search).
 * Bible text itself is not here: each app loads public-domain translation files in the BibleData shape.
 */

export const TRANSLATIONS = {
  ceb1917: { label: 'Ang Biblia (1917)', language: 'Bisaya', short: 'ABB' },
  kjv: { label: 'King James Version', language: 'English', short: 'KJV' },
  tgl1905: { label: 'Ang Dating Biblia (1905)', language: 'Tagalog', short: 'ADB' },
} as const;

export type TranslationCode = keyof typeof TRANSLATIONS;
export const TRANSLATION_CODES = Object.keys(TRANSLATIONS) as TranslationCode[];

export function isTranslationCode(value: unknown): value is TranslationCode {
  return typeof value === 'string' && value in TRANSLATIONS;
}

/** One translation: books in canonical order (Genesis = 0), each a list of chapters, each a list of verses. */
export interface BibleData {
  translation: TranslationCode;
  books: { name: string; chapters: string[][] }[];
}

/** [English, Cebuano (Ang Biblia 1917), Tagalog (Ang Dating Biblia 1905), extra abbreviations] */
const BOOKS: [string, string, string, string?][] = [
  ['Genesis', 'Genesis', 'Genesis', 'gn'],
  ['Exodus', 'Exodo', 'Exodo', 'ex'],
  ['Leviticus', 'Levitico', 'Levitico', 'lv'],
  ['Numbers', 'Numeros', 'Mga Bilang', 'nm'],
  ['Deuteronomy', 'Deuteronomio', 'Deuteronomio', 'dt'],
  ['Joshua', 'Josue', 'Josue', 'jos'],
  ['Judges', 'Mga Maghuhukom', 'Mga Hukom', 'jdg'],
  ['Ruth', 'Ruth', 'Ruth', 'rt'],
  ['1 Samuel', '1 Samuel', '1 Samuel', '1sa'],
  ['2 Samuel', '2 Samuel', '2 Samuel', '2sa'],
  ['1 Kings', '1 Mga Hari', '1 Mga Hari', '1ki'],
  ['2 Kings', '2 Mga Hari', '2 Mga Hari', '2ki'],
  ['1 Chronicles', '1 Cronicas', '1 Mga Cronica', '1ch'],
  ['2 Chronicles', '2 Cronicas', '2 Mga Cronica', '2ch'],
  ['Ezra', 'Esdras', 'Ezra'],
  ['Nehemiah', 'Nehemias', 'Nehemias'],
  ['Esther', 'Ester', 'Esther'],
  ['Job', 'Job', 'Job'],
  ['Psalms', 'Mga Salmo', 'Mga Awit', 'ps psa psalm salmo'],
  ['Proverbs', 'Mga Proverbio', 'Mga Kawikaan', 'pr prov'],
  ['Ecclesiastes', 'Ecclesiastes', 'Eclesiastes', 'ec eccl'],
  ['Song of Solomon', 'Ang Awit ni Salomon', 'Awit ng mga Awit', 'sos song'],
  ['Isaiah', 'Isaias', 'Isaias', 'is'],
  ['Jeremiah', 'Jeremias', 'Jeremias', 'jr'],
  ['Lamentations', 'Mga Pagbangotan', 'Mga Panaghoy', 'lam lamentaciones'],
  ['Ezekiel', 'Ezequiel', 'Ezekiel', 'ezk'],
  ['Daniel', 'Daniel', 'Daniel', 'dn'],
  ['Hosea', 'Oseas', 'Oseas'],
  ['Joel', 'Joel', 'Joel'],
  ['Amos', 'Amos', 'Amos'],
  ['Obadiah', 'Abdias', 'Obadias'],
  ['Jonah', 'Jonas', 'Jonas'],
  ['Micah', 'Miqueas', 'Mikas'],
  ['Nahum', 'Nahum', 'Nahum'],
  ['Habakkuk', 'Habacuc', 'Habacuc'],
  ['Zephaniah', 'Sofonias', 'Zefanias'],
  ['Haggai', 'Hageo', 'Hageo', 'haggeo'],
  ['Zechariah', 'Zacarias', 'Zacarias'],
  ['Malachi', 'Malaquias', 'Malakias'],
  ['Matthew', 'Mateo', 'Mateo', 'mt'],
  ['Mark', 'Marcos', 'Marcos', 'mk mrk'],
  ['Luke', 'Lucas', 'Lucas', 'lk'],
  ['John', 'Juan', 'Juan', 'jn jhn'],
  ['Acts', 'Mga Buhat', 'Mga Gawa', 'ac'],
  ['Romans', 'Mga Taga-Roma', 'Mga Taga-Roma', 'rm'],
  ['1 Corinthians', '1 Mga Taga-Corinto', '1 Mga Taga-Corinto', '1co'],
  ['2 Corinthians', '2 Mga Taga-Corinto', '2 Mga Taga-Corinto', '2co'],
  ['Galatians', 'Mga Taga-Galacia', 'Mga Taga-Galacia', 'ga'],
  ['Ephesians', 'Mga Taga-Efeso', 'Mga Taga-Efeso', 'eph'],
  ['Philippians', 'Mga Taga-Filipos', 'Mga Taga-Filipos', 'php phil'],
  ['Colossians', 'Mga Taga-Colosas', 'Mga Taga-Colosas', 'col'],
  ['1 Thessalonians', '1 Mga Taga-Tesalonica', '1 Mga Taga-Tesalonica', '1th'],
  ['2 Thessalonians', '2 Mga Taga-Tesalonica', '2 Mga Taga-Tesalonica', '2th'],
  ['1 Timothy', '1 Timoteo', '1 Kay Timoteo', '1ti'],
  ['2 Timothy', '2 Timoteo', '2 Kay Timoteo', '2ti'],
  ['Titus', 'Tito', 'Kay Tito'],
  ['Philemon', 'Filemon', 'Kay Filemon', 'phm'],
  ['Hebrews', 'Mga Hebreohanon', 'Sa Mga Hebreo', 'heb'],
  ['James', 'Santiago', 'Santiago', 'jas jm jacobo'],
  ['1 Peter', '1 Pedro', '1 Pedro', '1pe'],
  ['2 Peter', '2 Pedro', '2 Pedro', '2pe'],
  ['1 John', '1 Juan', '1 Juan', '1jn'],
  ['2 John', '2 Juan', '2 Juan', '2jn'],
  ['3 John', '3 Juan', '3 Juan', '3jn'],
  ['Jude', 'Judas', 'Judas'],
  ['Revelation', 'Pinadayag', 'Apocalipsis', 'rv rev bugna'],
];

/** Lowercase, drop accents, "Mga", "Taga-", "Kay", "Sa", spaces and dots: "1 Mga Taga-Corinto" → "1corinto". */
function normalizeBook(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(mga|taga|kay|kang|sa|ang|ni)\b/g, '')
    .replace(/^(i{1,3})\s+/, (_, roman: string) => String(roman.length)) // "II Timothy" → "2timothy"
    .replace(/[\s.\-]/g, '');
}

const BOOK_NAMES: { index: number; names: string[] }[] = BOOKS.map(([en, ceb, tgl, extra], index) => ({
  index,
  names: [...new Set([en, ceb, tgl, ...(extra?.split(' ') ?? [])].map(normalizeBook))],
}));

/** The English name of a book by its index (Genesis = 0). */
export function bookName(index: number, language: 'en' | 'ceb' | 'tgl' = 'en'): string {
  const book = BOOKS[index];
  if (!book) throw new Error(`No book ${index}`);
  return book[language === 'en' ? 0 : language === 'ceb' ? 1 : 2];
}

/** Find a book by any of its names or abbreviations: "Juan", "Roma", "1 Cor", "Ps". Null when unknown or unclear. */
export function findBook(text: string): number | null {
  const query = normalizeBook(text);
  if (!query) return null;
  const exact = BOOK_NAMES.find((book) => book.names.includes(query));
  if (exact) return exact.index;
  if (query.replace(/^\d/, '').length < 2) return null;
  // Otherwise the first book in canonical order that one of the names starts with ("Phil" → Philippians).
  const prefix = BOOK_NAMES.find((book) => book.names.some((name) => name.startsWith(query)));
  return prefix?.index ?? null;
}

export interface VerseRange {
  from: number;
  to: number;
}

export interface BibleRef {
  book: number;
  chapter: number;
  /** Empty for a whole chapter. */
  verses: VerseRange[];
}

const REF_RE = /^\s*(.+?)\s*(\d+)\s*(?:[:.]\s*([\d\s,\-–]+))?\s*$/;

/** Parse "Juan 3:16", "Roma 8:28-30", "Salmo 23", "1 Cor 13:4-7, 13". Null when it isn't a reference. */
export function parseRef(text: string): BibleRef | null {
  const m = text.match(REF_RE);
  if (!m) return null;
  const book = findBook(m[1] ?? '');
  const chapter = Number(m[2]);
  if (book === null || !chapter) return null;
  const verses: VerseRange[] = [];
  for (const part of (m[3] ?? '').split(',')) {
    if (!part.trim()) continue;
    const [a, b] = part.split(/[-–]/).map((n) => Number(n.trim()));
    if (!a || (b !== undefined && (!b || b < a))) return null;
    verses.push({ from: a, to: b ?? a });
  }
  return { book, chapter, verses };
}

/** "John 3:16-18" in the given language. */
export function formatRef(ref: BibleRef, language: 'en' | 'ceb' | 'tgl' = 'en'): string {
  const verses = ref.verses.map((v) => (v.from === v.to ? `${v.from}` : `${v.from}-${v.to}`)).join(', ');
  return `${bookName(ref.book, language)} ${ref.chapter}${verses ? `:${verses}` : ''}`;
}

export interface Verse {
  number: number;
  text: string;
}

/** The verses a reference points at in one translation. Empty when the translation doesn't have them. */
export function lookupRef(bible: BibleData, ref: BibleRef): Verse[] {
  const chapter = bible.books[ref.book]?.chapters[ref.chapter - 1];
  if (!chapter) return [];
  const ranges = ref.verses.length ? ref.verses : [{ from: 1, to: chapter.length }];
  return ranges.flatMap(({ from, to }) =>
    chapter.slice(from - 1, to).map((text, i) => ({ number: from + i, text })),
  );
}

export const TRANSLATION_LANGUAGE: Record<TranslationCode, 'en' | 'ceb' | 'tgl'> = {
  ceb1917: 'ceb',
  kjv: 'en',
  tgl1905: 'tgl',
};

export interface VerseSlide {
  /** "John 3:16" in the first translation's language. */
  ref: string;
  texts: { translation: TranslationCode; ref: string; text: string }[];
}

/**
 * Projector slides for a passage: one verse per slide, the chosen translations side by side.
 * Verses missing from a translation are left out of that slide.
 */
export function buildVerseSlides(ref: BibleRef, bibles: BibleData[]): VerseSlide[] {
  const perTranslation = bibles.map((bible) => ({ bible, verses: lookupRef(bible, ref) }));
  const numbers = [...new Set(perTranslation.flatMap((t) => t.verses.map((v) => v.number)))].sort((a, b) => a - b);
  return numbers.map((number) => {
    const one = { ...ref, verses: [{ from: number, to: number }] };
    const texts = perTranslation.flatMap(({ bible, verses }) => {
      const verse = verses.find((v) => v.number === number);
      return verse
        ? [{ translation: bible.translation, ref: formatRef(one, TRANSLATION_LANGUAGE[bible.translation]), text: verse.text }]
        : [];
    });
    return { ref: texts[0]?.ref ?? formatRef(one), texts };
  });
}

/** Verses containing every word of the query, for the console's quick search. */
export function searchText(bible: BibleData, query: string, limit = 50): { ref: BibleRef; text: string }[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const results: { ref: BibleRef; text: string }[] = [];
  bible.books.forEach((book, b) =>
    book.chapters.forEach((chapter, c) =>
      chapter.forEach((text, v) => {
        if (results.length >= limit) return;
        const lower = text.toLowerCase();
        if (words.every((w) => lower.includes(w))) {
          results.push({ ref: { book: b, chapter: c + 1, verses: [{ from: v + 1, to: v + 1 }] }, text });
        }
      }),
    ),
  );
  return results;
}

/** Well-known memory verses, one a day in turn. References use English book names. */
export const MEMORY_VERSES = [
  'John 3:16', 'Psalm 23:1', 'Proverbs 3:5-6', 'Philippians 4:13', 'Jeremiah 29:11', 'Romans 8:28', 'Isaiah 40:31',
  'Joshua 1:9', 'Matthew 11:28', 'Psalm 46:1', 'Romans 12:2', '2 Corinthians 5:17', 'Galatians 2:20', 'Ephesians 2:8-9',
  'Philippians 4:6-7', 'Hebrews 11:1', 'James 1:5', '1 Peter 5:7', '1 John 1:9', 'Psalm 119:105', 'Psalm 37:4',
  'Isaiah 41:10', 'Lamentations 3:22-23', 'Matthew 6:33', 'Matthew 5:16', 'John 14:6', 'John 15:5', 'Romans 5:8',
  'Romans 6:23', 'Romans 10:9', '1 Corinthians 10:13', '1 Corinthians 13:4', 'Galatians 5:22-23', 'Colossians 3:23',
  '2 Timothy 1:7', 'Hebrews 12:1', 'Psalm 27:1', 'Psalm 34:8', 'Psalm 51:10', 'Psalm 121:1-2', 'Micah 6:8',
  'Matthew 28:19-20', 'John 1:1', 'John 8:32', 'John 16:33', 'Acts 1:8', 'Romans 15:13', '1 Thessalonians 5:16-18',
  'Hebrews 4:16', 'Hebrews 13:8', 'James 4:8', '1 John 4:19', 'Revelation 3:20', 'Psalm 100:4', 'Nehemiah 8:10',
  'Zephaniah 3:17', 'Deuteronomy 31:6', 'Psalm 118:24', 'Ephesians 6:10', 'Philippians 1:6',
] as const;

/** The memory verse for a date: the same for everyone that day, a different one each day. */
export function verseOfTheDay(date = new Date()): BibleRef {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return parseRef(MEMORY_VERSES[day % MEMORY_VERSES.length]!)!;
}
