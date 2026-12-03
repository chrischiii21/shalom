import { isTranslationCode, type BibleData, type TranslationCode } from '@setflow/shared';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const loaded = new Map<string, BibleData | null>();

/** A translation from BIBLE_DIR, read once and kept in memory. Null when it isn't installed. */
export function loadBible(dir: string, code: TranslationCode): BibleData | null {
  const file = join(resolve(dir), `${code}.json`);
  if (!loaded.has(file)) loaded.set(file, existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as BibleData) : null);
  return loaded.get(file) ?? null;
}

export function installedTranslations(dir: string, codes: string[]): BibleData[] {
  return codes.filter(isTranslationCode).flatMap((code) => loadBible(dir, code) ?? []);
}
