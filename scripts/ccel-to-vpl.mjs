#!/usr/bin/env node
/**
 * Convert a CCEL ThML Bible (e.g. ccel.org/ccel/b/bible/ceb_b.xml, the public-domain Cebuano Ang Biblia 1917)
 * into the verse-per-line format scripts/import-bible.mjs reads.
 *
 *   node scripts/ccel-to-vpl.mjs ceb_b.xml > ceb_vpl.txt
 *
 * Expects 66 <div2> books in canonical order, <div3 title="… N"> chapters and <scripture passage="N" /> verse markers.
 */
import { readFileSync } from 'node:fs';

const CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const xml = readFileSync(process.argv[2], 'utf8');
const text = (html) =>
  html
    .replace(/<sup>.*?<\/sup>/gs, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();

let book = -1;
let chapter = 0;
const out = [];
const marker = /<div2\b[^>]*>|<div3\b[^>]*title="[^"]*?(\d+)"[^>]*>|<scripture passage="(\d+)"\s*\/>/g;
/** The verse being read: its "JHN 3:16" reference and where its text starts. */
let pending = null;
let m;
while ((m = marker.exec(xml))) {
  if (pending) out.push(`${pending.ref} ${text(xml.slice(pending.start, m.index))}`);
  pending = null;
  if (m[0].startsWith('<div2')) book++;
  else if (m[1]) chapter = Number(m[1]);
  else if (m[2] && CODES[book]) pending = { ref: `${CODES[book]} ${chapter}:${m[2]}`, start: marker.lastIndex };
}
if (pending) out.push(`${pending.ref} ${text(xml.slice(pending.start))}`);
if (book !== 65) console.error(`Warning: found ${book + 1} books, expected 66`);
process.stdout.write(out.join('\n') + '\n');
