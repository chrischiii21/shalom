import { TRANSLATION_CODES, TRANSLATIONS, type DeckSlide, type TranslationCode, type VerseSlide } from '@shalom/shared';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError, formatDate, tokenStore, type ServiceDetail } from './api';
import { useAuth, useChurchPath } from './auth';
import { ArrowIcon } from './components/ArrowIcon';
import { ChurchSpinner } from './components/ChurchSpinner';
import { blankDeckSlide, DeckEditor } from './components/DeckEditor';
import { ErrorText } from './components/ErrorText';
import { Toast } from './components/Toast';
import { useLoad } from './useLoad';

interface Sermon {
  title?: string;
  speaker?: string;
  mode: 'deck' | 'slides' | 'verses';
  deckSlides?: DeckSlide[];
  slideImages: string[];
  originalFileUrl?: string;
  verses: { ref: string; translations: TranslationCode[] }[];
  mainPoints: string[];
  status: 'draft' | 'submitted';
  updatedAt: string;
}

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function initialStarterDeck(title?: string, speaker?: string): DeckSlide[] {
  return [
    blankDeckSlide('title', { title, speaker }),
    blankDeckSlide('scripture', { title, speaker }),
    blankDeckSlide('content', { title, speaker }),
  ];
}

export function SermonEditor() {
  const { serviceId = '' } = useParams();
  const base = useChurchPath();
  const { user } = useAuth();
  const path = `${base}/services/${serviceId}/sermon`;
  const service = useLoad(() => api<ServiceDetail>(`${base}/services/${serviceId}`), [base, serviceId]);
  const loaded = useLoad(() => api<{ sermon: Sermon | null; syncedAt: string | null }>(path), [path]);
  const installed = useLoad(() => api<{ installed: TranslationCode[] }>('/bible/translations'), []);

  const [sermon, setSermon] = useState<Sermon>(() => ({
    mode: 'deck',
    speaker: user?.name ?? '',
    deckSlides: initialStarterDeck(undefined, user?.name),
    slideImages: [],
    verses: [],
    mainPoints: [],
    status: 'draft',
    updatedAt: '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (loaded.data?.sermon) {
      const s = loaded.data.sermon;
      setSermon({
        ...s,
        deckSlides: s.deckSlides?.length ? s.deckSlides : initialStarterDeck(s.title, s.speaker),
      });
    }
  }, [loaded.data]);

  // Poll sync status while waiting for the Projector Console so "On the projector" updates automatically.
  useEffect(() => {
    if (sermon.status !== 'submitted') return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loaded.reload();
    }, 12_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') loaded.reload();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [sermon.status, loaded.reload]);

  const save = async (status?: 'draft' | 'submitted') => {
    setBusy('save');
    setError(null);
    setSaved(null);
    try {
      const { title, speaker, mode, deckSlides, verses, mainPoints } = sermon;
      const res = await api<{ sermon: Sermon }>(path, {
        method: 'PUT',
        body: { title, speaker, mode, deckSlides, verses, mainPoints, ...(status ? { status } : {}) },
      });
      setSermon({
        ...res.sermon,
        deckSlides: res.sermon.deckSlides?.length ? res.sermon.deckSlides : deckSlides,
      });
      setSaved(
        status === 'submitted'
          ? 'Saved and pushed. The Projector Console syncs your slides automatically.'
          : 'Draft saved.',
      );
      loaded.reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const switchMode = (nextMode: Sermon['mode']) => {
    if (nextMode === 'deck' && (!sermon.deckSlides || sermon.deckSlides.length === 0)) {
      const built: DeckSlide[] = [blankDeckSlide('title', { title: sermon.title, speaker: sermon.speaker })];
      for (const v of sermon.verses) {
        built.push({
          ...blankDeckSlide('scripture'),
          verseRef: v.ref,
          translations: v.translations,
        });
      }
      for (const pt of sermon.mainPoints) {
        built.push({
          ...blankDeckSlide('content'),
          title: pt,
          bullets: [],
        });
      }
      if (built.length === 1) built.push(blankDeckSlide('content'));
      setSermon({ ...sermon, mode: nextMode, deckSlides: built });
      return;
    }
    setSermon({ ...sermon, mode: nextMode });
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('upload');
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api${path}/upload?name=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenStore.get()}`, 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(res.status, data.error ?? 'The upload failed');
      setSermon({ ...sermon, ...data.sermon, title: sermon.title, speaker: sermon.speaker });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach Shalom. Check your internet connection.");
    } finally {
      setBusy(null);
    }
  };

  if (service.error || loaded.error) return <ErrorText error={service.error ?? loaded.error} />;
  if (!service.data || !loaded.data) return <ChurchSpinner inline label="Loading sermon…" />;
  const syncedAt = loaded.data.syncedAt;
  const synced = sermon.status === 'submitted' && syncedAt && sermon.updatedAt && syncedAt >= sermon.updatedAt;
  const available = installed.data?.installed ?? [];

  return (
    <div className="space-y-5">
      <Link to="/services" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
        <ArrowIcon dir="left" className="size-4 transition-transform group-hover:-translate-x-0.5" />
        <span>Services</span>
      </Link>

      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Sermon for {formatDate(service.data.service.date)}</p>
            <h1 className="title mt-1">{sermon.title?.trim() || 'Untitled sermon'}</h1>
            {sermon.speaker && <p className="mt-0.5 text-sm text-muted">Speaker: {sermon.speaker}</p>}
          </div>
          <div className="flex flex-col items-end gap-1">
            <span
              className={`chip ${
                sermon.status === 'submitted'
                  ? synced
                    ? 'border border-ready/25 bg-ready-soft text-ready'
                    : 'border border-accent/25 bg-accent-soft text-accent-ink'
                  : 'border border-warn/25 bg-warn-soft text-warn'
              }`}
            >
              {sermon.status === 'submitted' ? (synced ? 'On the projector' : 'Sent · awaiting sync') : 'Draft'}
            </span>
            {synced && <span className="font-mono text-[11px] text-muted">Synced {new Date(syncedAt!).toLocaleString()}</span>}
          </div>
        </div>
      </section>

      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="title">Sermon title</label>
            <input id="title" className="field" value={sermon.title ?? ''} onChange={(e) => setSermon({ ...sermon, title: e.target.value })} autoComplete="off" placeholder="e.g. Walking in Grace" />
          </div>
          <div>
            <label className="label" htmlFor="speaker">Speaker</label>
            <input id="speaker" className="field" value={sermon.speaker ?? ''} onChange={(e) => setSermon({ ...sermon, speaker: e.target.value })} autoComplete="name" placeholder="Pastor name" />
          </div>
        </div>
        <div>
          <p className="section-label mb-2">Title slide preview</p>
          <SlidePreview title={sermon.title?.trim() || 'Untitled sermon'} body={sermon.speaker} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="How you'll build the sermon" className="card inline-flex rounded-2xl p-1">
          {(
            [
              ['deck', 'Slide deck editor'],
              ['verses', 'Quick verses'],
              ['slides', 'Import .pptx / PDF'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={sermon.mode === mode}
              className={`rounded-xl px-4 py-1.5 text-sm font-semibold transition ${
                sermon.mode === mode ? 'bg-accent text-white shadow-xs' : 'text-muted hover:text-ink'
              }`}
              onClick={() => switchMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sermon.mode === 'deck' ? (
        <DeckEditor
          slides={sermon.deckSlides ?? []}
          onChange={(deckSlides) => setSermon({ ...sermon, deckSlides })}
          servicePath={path}
          sermonTitle={sermon.title}
          speaker={sermon.speaker}
          available={available}
        />
      ) : sermon.mode === 'slides' ? (
        <section className="card space-y-4">
          <div className="glass-strong rounded-xl border-dashed p-5 transition hover:border-accent/50">
            <label className="label" htmlFor="file">PowerPoint (.pptx) or PDF</label>
            <input
              id="file"
              type="file"
              accept=".pptx,.ppt,.odp,.pdf,application/pdf"
              onChange={upload}
              disabled={busy !== null}
              className="block w-full text-sm text-muted file:mr-4 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:bg-subtle"
            />
            {busy === 'upload' && <p role="status" className="mt-2 text-sm text-muted">Uploading and converting your slides. This can take a minute…</p>}
            <p className="mt-2 text-xs text-muted">Each slide becomes an image. Animations and transitions aren&apos;t kept. Check the preview below before submitting.</p>
          </div>
          {sermon.slideImages.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {sermon.slideImages.map((src, i) => (
                  <div key={src} className="space-y-1">
                    <img src={`${API_BASE}${src}`} alt={`Slide ${i + 1}`} className="aspect-video w-full rounded-xl border border-line bg-black object-contain shadow-xs" loading="lazy" />
                    <p className="font-mono text-[11px] text-faint">Slide {i + 1}</p>
                  </div>
                ))}
              </div>
              {sermon.originalFileUrl && (
                <a href={`${API_BASE}${sermon.originalFileUrl}`} className="inline-block text-sm font-medium text-accent-ink hover:underline" download>
                  Download the original file
                </a>
              )}
            </>
          )}
        </section>
      ) : (
        <VerseList sermon={sermon} available={available} onChange={setSermon} />
      )}

      <ErrorText error={error} />
      <Toast message={saved} onClose={() => setSaved(null)} />
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={busy !== null} onClick={() => save('submitted')}>
          {sermon.status === 'submitted' ? 'Save & sync to projector' : 'Submit & sync to projector'}
        </button>
        <button className="btn-ghost" disabled={busy !== null} onClick={() => save(sermon.status === 'submitted' ? undefined : 'draft')}>
          Save draft
        </button>
      </div>
    </div>
  );
}

function VerseList({ sermon, available, onChange }: { sermon: Sermon; available: TranslationCode[]; onChange: (s: Sermon) => void }) {
  const setVerse = (i: number, patch: Partial<Sermon['verses'][number]>) =>
    onChange({ ...sermon, verses: sermon.verses.map((v, j) => (j === i ? { ...v, ...patch } : v)) });
  const lastTranslations = sermon.verses.at(-1)?.translations ?? (['ceb1917', 'kjv'] as TranslationCode[]);
  return (
    <>
      <section className="space-y-3">
        {sermon.verses.map((verse, i) => (
          <div key={i} className="card space-y-3">
            <div className="flex gap-2">
              <input
                className="field"
                aria-label={`Verse ${i + 1}`}
                placeholder="Juan 3:16 or Roma 8:28-30"
                value={verse.ref}
                onChange={(e) => setVerse(i, { ref: e.target.value })}
                autoComplete="off"
              />
              <button type="button" className="btn-ghost text-live" onClick={() => onChange({ ...sermon, verses: sermon.verses.filter((_, j) => j !== i) })}>
                Remove
              </button>
            </div>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Translations (one or two)</legend>
              {TRANSLATION_CODES.map((code) => {
                const checked = verse.translations.includes(code);
                const disabled = !checked && verse.translations.length >= 2;
                return (
                  <label
                    key={code}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium transition ${
                      checked
                        ? 'border-accent bg-accent-soft text-accent-ink'
                        : disabled
                          ? 'cursor-not-allowed border-line bg-subtle/40 text-faint'
                          : 'glass-strong text-muted hover:text-ink'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      disabled={disabled}
                      onChange={(e) =>
                        setVerse(i, {
                          translations: e.target.checked
                            ? [...verse.translations, code]
                            : verse.translations.filter((c) => c !== code),
                        })
                      }
                    />
                    {TRANSLATIONS[code].language} ({TRANSLATIONS[code].label})
                  </label>
                );
              })}
            </fieldset>
            <VersePreview reference={verse.ref} translations={verse.translations} available={available} />
          </div>
        ))}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => onChange({ ...sermon, verses: [...sermon.verses, { ref: '', translations: lastTranslations }] })}
        >
          + Add a verse
        </button>
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="section-label">Main points (optional)</h2>
          <p className="mt-1 text-xs text-muted">Each point becomes its own slide after the verses.</p>
        </div>
        {sermon.mainPoints.map((point, i) => (
          <div key={i} className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
            <div className="flex gap-2">
              <input
                className="field"
                aria-label={`Main point ${i + 1}`}
                placeholder={`Point ${i + 1}`}
                value={point}
                onChange={(e) => onChange({ ...sermon, mainPoints: sermon.mainPoints.map((p, j) => (j === i ? e.target.value : p)) })}
                autoComplete="off"
              />
              <button type="button" className="btn-ghost text-live" onClick={() => onChange({ ...sermon, mainPoints: sermon.mainPoints.filter((_, j) => j !== i) })}>
                Remove
              </button>
            </div>
            <SlidePreview body={point || 'Your point appears here'} className="max-w-xs" />
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => onChange({ ...sermon, mainPoints: [...sermon.mainPoints, ''] })}>
          + Add a point
        </button>
      </section>
    </>
  );
}

function VersePreview({ reference, translations, available }: { reference: string; translations: TranslationCode[]; available: TranslationCode[] }) {
  const [slides, setSlides] = useState<VerseSlide[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!reference.trim() || translations.length === 0) return setSlides([]);
    const timer = setTimeout(() => {
      api<{ slides: VerseSlide[] }>(`/bible/passage?ref=${encodeURIComponent(reference)}&t=${translations.join(',')}`).then(
        (res) => {
          setSlides(res.slides);
          setError(null);
        },
        (e: Error) => {
          setSlides([]);
          setError(e.message);
        },
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [reference, translations]);

  const missing = translations.filter((t) => !available.includes(t));
  return (
    <div className="space-y-2">
      {error && reference.trim() && <p className="text-sm text-warn">{error}</p>}
      {missing.length > 0 && (
        <p className="text-xs text-muted">
          {missing.map((t) => TRANSLATIONS[t].label).join(' and ')} {missing.length > 1 ? "aren't" : "isn't"} installed on the server yet, so the preview can&apos;t show {missing.length > 1 ? 'them' : 'it'}.
        </p>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {slides.map((slide, i) => (
          <div key={i} className="flex aspect-video gap-3 rounded-xl border border-line bg-black p-3.5 text-white shadow-xs">
            {slide.texts.map((t) => (
              <div key={t.translation} className="flex flex-1 flex-col justify-center">
                <p className="mb-1 text-[10px] font-bold opacity-80">{t.ref}</p>
                <p className="text-[11px] leading-snug">{t.text}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A text slide as the projector shows it by default: crisp white on black. */
function SlidePreview({ title, body, className = '' }: { title?: string; body?: string; className?: string }) {
  return (
    <div className={`flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-line bg-black p-5 text-center text-white shadow-xs ${className}`}>
      {title && <p className="text-lg leading-tight font-bold tracking-tight sm:text-xl">{title}</p>}
      {body && <p className={`whitespace-pre-line ${title ? 'text-xs opacity-80' : 'text-sm sm:text-base'}`}>{body}</p>}
    </div>
  );
}
