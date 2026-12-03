#!/usr/bin/env node
/**
 * Convert a verse-per-line Bible file into data/bible/<code>.json, the shape the console and server read.
 *
 *   node scripts/import-bible.mjs <ceb1917|kjv|tgl1905> <file.txt>
 *
 * Each line: a USFM book code, chapter:verse, then the text, e.g. "JHN 3:16 For God so loved…"
 * (eBible.org's *_vpl.txt files use this format). Lines that don't match are skipped.
 * Only import public-domain text: Ang Biblia 1917, KJV, Ang Dating Biblia 1905.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
// Other spellings some verse-per-line files use (eBible's VPL, for one).
const ALIASES = { SOL: 'SNG', EZE: 'EZK', JOE: 'JOL', NAH: 'NAM', MAR: 'MRK', JOH: 'JHN', PHI: 'PHP', JAM: 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN' };
const [code, file] = process.argv.slice(2);
if (!['ceb1917', 'kjv', 'tgl1905'].includes(code ?? '') || !file) {
  console.error('Usage: node scripts/import-bible.mjs <ceb1917|kjv|tgl1905> <file.txt>');
  process.exit(1);
}

const books = CODES.map((c) => ({ name: c, chapters: [] }));
let count = 0;
for (const line of readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
  const m = line.match(/^([1-3]?[A-Z]{2,3})\s+(\d+):(\d+)\s+(.*)$/);
  const book = m && books[CODES.indexOf(ALIASES[m[1]] ?? m[1])];
  if (!book) continue;
  const chapter = (book.chapters[Number(m[2]) - 1] ??= []);
  // Square brackets mark words the translators supplied (italic in print); keep the words, drop the brackets.
  chapter[Number(m[3]) - 1] = m[4].replace(/[[\]¶]/g, '').replace(/\s+/g, ' ').trim();
  count++;
}
for (const book of books) book.chapters = Array.from(book.chapters, (ch) => Array.from(ch ?? [], (v) => v ?? ''));

const missing = books.filter((b) => b.chapters.length === 0).map((b) => b.name);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'bible', `${code}.json`);
writeFileSync(out, JSON.stringify({ translation: code, books }));
console.log(`Wrote ${count} verses to ${out}${missing.length ? `. Missing books: ${missing.join(' ')}` : ''}`);
