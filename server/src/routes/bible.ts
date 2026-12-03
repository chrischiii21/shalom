import { buildVerseSlides, formatRef, isTranslationCode, lookupRef, parseRef, TRANSLATION_CODES, TRANSLATION_LANGUAGE, verseOfTheDay } from '@setflow/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../config';
import { installedTranslations } from '../lib/bible';
import { badRequest } from '../lib/errors';
import { requireAuth } from '../middleware/auth';

const PassageQuery = z.object({
  ref: z.string().trim().min(1).max(100),
  t: z.string().default('ceb1917,kjv'),
});

/** Verse lookups for the pastor portal's slide preview. Bible text is public domain, but only members use it. */
export function bibleRouter(config: Config): Router {
  const router = Router();
  router.use(requireAuth(config));

  router.get('/translations', (_req, res) => {
    res.json({ installed: installedTranslations(config.BIBLE_DIR, TRANSLATION_CODES).map((b) => b.translation) });
  });

  // Today's memory verse in the chosen translations, for the home screens.
  router.get('/daily', (req, res) => {
    const codes = (typeof req.query.t === 'string' ? req.query.t : 'ceb1917,kjv').split(',').filter(isTranslationCode);
    const ref = verseOfTheDay();
    const bibles = installedTranslations(config.BIBLE_DIR, codes);
    const texts = bibles
      .map((bible) => ({
        translation: bible.translation,
        ref: formatRef(ref, TRANSLATION_LANGUAGE[bible.translation]),
        text: lookupRef(bible, ref).map((v) => v.text).join(' '),
      }))
      .filter((t) => t.text);
    res.json({ ref: formatRef(ref), texts });
  });

  router.get('/passage', (req, res) => {
    const { ref: text, t } = PassageQuery.parse(req.query);
    const ref = parseRef(text);
    if (!ref || ref.verses.length === 0) throw badRequest('Write the reference like Juan 3:16 or Roma 8:28-30');
    const codes = t.split(',').filter(isTranslationCode);
    const bibles = installedTranslations(config.BIBLE_DIR, codes);
    res.json({ ref: formatRef(ref), slides: buildVerseSlides(ref, bibles), missing: codes.filter((c) => !bibles.some((b) => b.translation === c)) });
  });

  return router;
}
