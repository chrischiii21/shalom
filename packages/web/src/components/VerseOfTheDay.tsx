import { useState } from 'react';
import { api } from '../api';
import { useLoad } from '../useLoad';

interface DailyVerse {
  ref: string;
  texts: { translation: string; ref: string; text: string }[];
}

const LANGUAGE: Record<string, string> = { ceb1917: 'Bisaya', kjv: 'English', tgl1905: 'Tagalog' };

/** Today's memory verse, presented as a hero highlight across the apps. */
export function VerseOfTheDay({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const daily = useLoad(() => api<DailyVerse>('/bible/daily?t=ceb1917,kjv'), []);
  const [shown, setShown] = useState(0);
  const texts = daily.data?.texts ?? [];
  const verse = texts[shown] ?? texts[0];
  if (!verse) return null;

  return (
    <section
      aria-labelledby="votd-title"
      className={`hero-brand relative overflow-hidden rounded-[24px] ${compact ? 'p-5' : 'p-6 sm:p-7'} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-white/10 blur-2xl"
      />
      <div className="relative flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
            </span>
            <div>
              <h2 id="votd-title" className="font-mono text-[11px] font-semibold tracking-[0.14em] uppercase opacity-90">
                Daily memory verse
              </h2>
            </div>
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

        <blockquote className={`${compact ? 'text-base leading-relaxed' : 'text-lg leading-relaxed sm:text-[1.38rem] sm:leading-snug'} font-semibold tracking-[-0.015em]`}>
          &ldquo;{verse.text}&rdquo;
        </blockquote>

        <div className="flex items-center justify-between pt-0.5">
          <span className="relative inline-flex items-center rounded-full bg-white/20 px-3.5 py-1 font-mono text-xs font-semibold backdrop-blur-xs">
            {verse.ref}
          </span>
        </div>
      </div>
    </section>
  );
}
