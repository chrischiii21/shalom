import { formatRef, lookupRef, TRANSLATION_LANGUAGE, verseOfTheDay, type TranslationCode } from '@shalom/shared';
import { useEffect, useState } from 'react';
import { bridge } from './bridge';

interface DailyText {
  translation: TranslationCode;
  ref: string;
  text: string;
}

const LANGUAGE: Record<string, string> = { ceb1917: 'Bisaya', kjv: 'English', tgl1905: 'Tagalog' };

/** Hero Daily Memory Verse computed offline from bundled Bibles, falling back to the server API. */
/** `fill` stretches the card to its container's height with the verse centred, for the launcher's side column. */
export function DailyVerseHero({ compact = false, fill = false }: { compact?: boolean; fill?: boolean }) {
  const [texts, setTexts] = useState<DailyText[]>([]);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const ref = verseOfTheDay();
      const bibles = await bridge.loadBibles().catch(() => []);
      if (!active) return;
      const order: TranslationCode[] = ['ceb1917', 'kjv'];
      const local = order
        .map((code) => bibles.find((b) => b.translation === code))
        .filter((b): b is NonNullable<typeof b> => Boolean(b))
        .map((bible) => ({
          translation: bible.translation,
          ref: formatRef(ref, TRANSLATION_LANGUAGE[bible.translation]),
          text: lookupRef(bible, ref)
            .map((v) => v.text)
            .join(' '),
        }))
        .filter((t) => t.text);

      if (local.length > 0) {
        setTexts(local);
        return;
      }

      const res = await bridge.api<{ texts: DailyText[] }>('/bible/daily?t=ceb1917,kjv').catch(() => null);
      if (active && res?.ok && res.data?.texts?.length) {
        setTexts(res.data.texts);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const verse = texts[shown] ?? texts[0];
  if (!verse) return null;

  return (
    <section
      aria-labelledby="console-votd-title"
      className={`hero-brand relative overflow-hidden rounded-[24px] ${compact ? 'p-5' : 'p-6 sm:p-7'} ${fill ? 'flex h-full flex-col' : ''}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-white/10 blur-2xl"
      />
      <div className={`relative flex flex-col gap-3.5 ${fill ? 'flex-1' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
            </span>
            <h2 id="console-votd-title" className="font-mono text-[11px] font-semibold tracking-[0.14em] uppercase opacity-90">
              Daily memory verse
            </h2>
          </div>

          {texts.length > 1 && (
            <div role="radiogroup" aria-label="Language" className="inline-flex rounded-xl bg-black/15 p-1 text-xs font-semibold backdrop-blur-xs">
              {texts.map((t, i) => (
                <button
                  key={t.translation}
                  type="button"
                  role="radio"
                  aria-checked={i === shown}
                  onClick={() => setShown(i)}
                  className={`rounded-lg px-3 py-1 transition ${
                    i === shown ? 'bg-white text-accent-ink shadow-xs' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {LANGUAGE[t.translation] ?? t.translation}
                </button>
              ))}
            </div>
          )}
        </div>

        <blockquote
          className={`${
            compact
              ? 'text-sm leading-relaxed'
              : fill
                ? 'my-auto text-xl leading-snug sm:text-[1.6rem] xl:text-[1.9rem] xl:leading-[1.3]'
                : 'text-lg leading-relaxed sm:text-[1.35rem] sm:leading-snug'
          } font-semibold tracking-[-0.015em]`}
        >
          &ldquo;{verse.text}&rdquo;
        </blockquote>

        <div>
          <span className="inline-flex items-center rounded-full bg-white/20 px-3.5 py-1 font-mono text-xs font-semibold backdrop-blur-xs">
            {verse.ref}
          </span>
        </div>
      </div>
    </section>
  );
}
