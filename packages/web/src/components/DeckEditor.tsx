import {
  DECK_BACKGROUNDS,
  DECK_LAYOUT_META,
  TRANSLATION_CODES,
  TRANSLATIONS,
  type DeckSlide,
  type DeckSlideLayout,
  type TranslationCode,
  type VerseSlide,
} from '@setflow/shared';
import { api, ApiError, tokenStore } from '../api';
import { Select } from './Select';
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function blankDeckSlide(layout: DeckSlideLayout, defaults?: { title?: string; speaker?: string }): DeckSlide {
  const id = uid();
  switch (layout) {
    case 'title':
      return {
        id,
        layout,
        subtitle: 'Sunday Message',
        title: defaults?.title?.trim() || 'Walking in Grace',
        body: defaults?.speaker?.trim() || '',
        align: 'center',
      };
    case 'scripture':
      return {
        id,
        layout,
        title: 'Scripture Reading',
        verseRef: 'Juan 3:16',
        translations: ['ceb1917', 'kjv'],
      };
    case 'two-column':
      return {
        id,
        layout,
        subtitle: 'Key Comparison',
        title: 'Point A',
        body: 'First perspective or scripture truth',
        secondaryTitle: 'Point B',
        secondaryBody: 'Second perspective or application',
      };
    case 'quote':
      return {
        id,
        layout,
        title: 'Reflection',
        body: 'Grace meets us right where we are, and never leaves us there.',
        subtitle: defaults?.speaker?.trim() || 'Pastor Note',
        align: 'center',
      };
    case 'image':
      return {
        id,
        layout,
        title: '',
        subtitle: '',
        imageUrl: '',
      };
    default:
      return {
        id,
        layout: 'content',
        title: 'Main Point',
        body: '',
        bullets: ['First supporting thought', 'How this applies this week'],
        align: 'left',
      };
  }
}

const DEFAULT_SLIDE_BG = 'radial-gradient(ellipse 90% 80% at 50% 10%, #16233b 0%, #090d16 70%, #05070b 100%)';

const size = (px: number) => `${(px / 1080) * 100}cqh`;

function isLightText(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

/** 16:9 container-scaled slide preview matching Console Output projection faithfully. */
export function DeckSlidePreview({
  slide,
  verseSlides,
  className = '',
}: {
  slide: DeckSlide;
  verseSlides?: VerseSlide[];
  className?: string;
}) {
  const bg = slide.background || DEFAULT_SLIDE_BG;
  const textColor = slide.textColor || '#f8fafc';
  const lightInk = isLightText(textColor);
  const cardSurface: CSSProperties = {
    background: lightInk ? 'rgb(255 255 255 / 0.10)' : 'rgb(0 0 0 / 0.06)',
    border: lightInk ? '1px solid rgb(255 255 255 / 0.16)' : '1px solid rgb(0 0 0 / 0.10)',
  };

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-xl border border-line select-none ${className}`}
      style={{ containerType: 'size', background: bg, color: textColor }}
    >
      {slide.layout === 'image' && (
        <div className="absolute inset-0 flex items-center justify-center">
          {slide.imageUrl ? (
            <img src={`${API_BASE}${slide.imageUrl}`} alt="" className="size-full object-contain" />
          ) : (
            <div className="flex flex-col items-center gap-[1.5cqh] text-center opacity-60">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="size-[12cqh]" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="m21 15-5-5L5 20" />
              </svg>
              <span style={{ fontSize: size(36) }}>Upload a slide graphic below</span>
            </div>
          )}
          {(slide.title || slide.subtitle) && (
            <div
              className="absolute inset-x-[4cqw] bottom-[4cqh] rounded-[1.8cqh] px-[3cqw] py-[2cqh]"
              style={{
                background: lightInk ? 'rgb(8 10 16 / 0.68)' : 'rgb(255 255 255 / 0.84)',
                backdropFilter: 'blur(12px)',
              }}
            >
              {slide.title && <p className="font-bold leading-tight" style={{ fontSize: size(46) }}>{slide.title}</p>}
              {slide.subtitle && <p className="mt-[0.5cqh] opacity-85" style={{ fontSize: size(30) }}>{slide.subtitle}</p>}
            </div>
          )}
        </div>
      )}

      {slide.layout === 'scripture' && (
        <div className="absolute inset-0 flex flex-col justify-center p-[6cqw]">
          {verseSlides && verseSlides.length > 0 ? (
            <div className="flex gap-[4cqw]">
              {verseSlides[0]!.texts.map((t) => (
                <div key={t.translation} className="flex flex-1 flex-col justify-center">
                  <p className="mb-[1.8cqh] font-bold tracking-tight opacity-80" style={{ fontSize: size(38) }}>
                    {t.ref}
                  </p>
                  <p style={{ fontSize: size(48), lineHeight: 1.35 }}>{t.text}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center">
              <p className="font-mono uppercase tracking-[0.14em] opacity-70" style={{ fontSize: size(28) }}>
                Scripture slide
              </p>
              <p className="mt-[1.8cqh] font-bold" style={{ fontSize: size(68) }}>
                {slide.verseRef || 'Enter a Bible reference'}
              </p>
            </div>
          )}
        </div>
      )}

      {slide.layout === 'title' && (
        <div
          className={`absolute inset-0 flex flex-col justify-center px-[8cqw] py-[6cqh] ${
            slide.align === 'left' ? 'items-start text-left' : 'items-center text-center'
          }`}
        >
          <div className="max-w-[84cqw] space-y-[2.5cqh]">
            {slide.subtitle && (
              <p className="font-mono font-semibold tracking-[0.16em] uppercase opacity-75" style={{ fontSize: size(28) }}>
                {slide.subtitle}
              </p>
            )}
            <h3 className="font-bold leading-[1.06] tracking-[-0.025em]" style={{ fontSize: size(92) }}>
              {slide.title || 'Untitled slide'}
            </h3>
            {slide.body && (
              <p className="whitespace-pre-line opacity-85" style={{ fontSize: size(44) }}>
                {slide.body}
              </p>
            )}
          </div>
        </div>
      )}

      {slide.layout === 'quote' && (
        <div
          className={`absolute inset-0 flex flex-col justify-center px-[9cqw] py-[7cqh] ${
            slide.align === 'left' ? 'items-start text-left' : 'items-center text-center'
          }`}
        >
          <div className="max-w-[82cqw] space-y-[2.8cqh]">
            {slide.title && (
              <p className="font-mono font-semibold tracking-[0.14em] uppercase opacity-75" style={{ fontSize: size(26) }}>
                {slide.title}
              </p>
            )}
            <blockquote className="font-semibold italic leading-[1.28]" style={{ fontSize: size(62) }}>
              &ldquo;{slide.body || 'Write your quote or scripture thought…'}&rdquo;
            </blockquote>
            {slide.subtitle && (
              <p className="font-semibold" style={{ fontSize: size(34), color: 'var(--sf-accent-ink)' }}>
                — {slide.subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      {slide.layout === 'two-column' && (
        <div className="absolute inset-0 flex flex-col justify-center gap-[3.5cqh] px-[6cqw] py-[6cqh]">
          {slide.subtitle && (
            <h3 className="font-bold leading-tight tracking-[-0.02em]" style={{ fontSize: size(56) }}>
              {slide.subtitle}
            </h3>
          )}
          <div className="grid grid-cols-2 gap-[3cqw]">
            <div className="flex flex-col gap-[1.8cqh] rounded-[2cqh] p-[3.2cqw]" style={cardSurface}>
              {slide.title && (
                <h4 className="font-bold leading-snug" style={{ fontSize: size(48), color: 'var(--sf-accent-ink)' }}>
                  {slide.title}
                </h4>
              )}
              {slide.body && (
                <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(38) }}>
                  {slide.body}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-[1.8cqh] rounded-[2cqh] p-[3.2cqw]" style={cardSurface}>
              {slide.secondaryTitle && (
                <h4 className="font-bold leading-snug" style={{ fontSize: size(48), color: 'var(--sf-accent-ink)' }}>
                  {slide.secondaryTitle}
                </h4>
              )}
              {slide.secondaryBody && (
                <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(38) }}>
                  {slide.secondaryBody}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {slide.layout === 'content' && (
        <div
          className={`absolute inset-0 flex flex-col justify-center px-[7cqw] py-[6cqh] ${
            slide.align === 'center' ? 'items-center text-center' : 'items-start text-left'
          }`}
        >
          <div className="w-full max-w-[86cqw] space-y-[2.6cqh]">
            {slide.title && (
              <h3 className="font-bold leading-[1.12] tracking-[-0.02em]" style={{ fontSize: size(66) }}>
                {slide.title}
              </h3>
            )}
            {slide.body && (
              <p className="whitespace-pre-line leading-[1.38] opacity-90" style={{ fontSize: size(44) }}>
                {slide.body}
              </p>
            )}
            {slide.bullets && slide.bullets.filter((b) => b.trim()).length > 0 && (
              <ul className="space-y-[1.8cqh]">
                {slide.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li
                      key={i}
                      className={`flex items-baseline gap-[1.6cqw] ${slide.align === 'center' ? 'justify-center' : ''}`}
                    >
                      <span className="inline-block size-[1.3cqh] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      <span className="leading-[1.34]" style={{ fontSize: size(44) }}>
                        {b}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DeckEditor({
  slides,
  onChange,
  servicePath,
  sermonTitle,
  speaker,
  available,
}: {
  slides: DeckSlide[];
  onChange: (next: DeckSlide[]) => void;
  servicePath: string;
  sermonTitle?: string;
  speaker?: string;
  available: TranslationCode[];
}) {
  const [selected, setSelected] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [verseCache, setVerseCache] = useState<Record<string, VerseSlide[]>>({});
  const addRef = useRef<HTMLDivElement>(null);

  const activeIdx = Math.min(selected, Math.max(slides.length - 1, 0));
  const active = slides[activeIdx];

  useEffect(() => {
    if (!addOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!addRef.current?.contains(e.target as Node)) setAddOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [addOpen]);

  // Fetch scripture preview whenever active scripture slide changes.
  useEffect(() => {
    if (!active || active.layout !== 'scripture') return;
    const ref = active.verseRef?.trim();
    const trans = (active.translations ?? ['ceb1917', 'kjv']).join(',');
    if (!ref || !trans) return;
    const key = `${ref}::${trans}`;
    const timer = setTimeout(() => {
      api<{ slides: VerseSlide[] }>(`/bible/passage?ref=${encodeURIComponent(ref)}&t=${trans}`)
        .then((res) => setVerseCache((prev) => ({ ...prev, [key]: res.slides })))
        .catch(() => setVerseCache((prev) => ({ ...prev, [key]: [] })));
    }, 300);
    return () => clearTimeout(timer);
  }, [active?.id, active?.layout, active?.verseRef, active?.translations?.join(',')]);

  // Keyboard navigation during fullscreen presentation preview
  useEffect(() => {
    if (!presentOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresentOpen(false);
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        setSelected((i) => Math.min(i + 1, slides.length - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSelected((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentOpen, slides.length]);

  const updateSlide = (patch: Partial<DeckSlide>) => {
    if (!active) return;
    onChange(slides.map((s, i) => (i === activeIdx ? { ...s, ...patch } : s)));
  };

  const addSlide = (layout: DeckSlideLayout) => {
    const nextSlide = blankDeckSlide(layout, { title: sermonTitle, speaker });
    const insertAt = slides.length ? activeIdx + 1 : 0;
    const next = [...slides];
    next.splice(insertAt, 0, nextSlide);
    onChange(next);
    setSelected(insertAt);
    setAddOpen(false);
  };

  const duplicateSlide = () => {
    if (!active) return;
    const copy: DeckSlide = {
      ...active,
      id: uid(),
      bullets: active.bullets ? [...active.bullets] : undefined,
      translations: active.translations ? [...active.translations] : undefined,
    };
    const next = [...slides];
    next.splice(activeIdx + 1, 0, copy);
    onChange(next);
    setSelected(activeIdx + 1);
  };

  const moveSlide = (by: -1 | 1) => {
    const target = activeIdx + by;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [moved] = next.splice(activeIdx, 1);
    next.splice(target, 0, moved!);
    onChange(next);
    setSelected(target);
  };

  const removeSlide = () => {
    if (!active || slides.length <= 1) return;
    const next = slides.filter((_, i) => i !== activeIdx);
    onChange(next);
    setSelected(Math.max(0, activeIdx - 1));
  };

  const uploadSlideImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !active) return;
    setUploading(true);
    setUploadError(null);
    try {
      const res = await fetch(`${API_BASE}/api${servicePath}/slide-image?name=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenStore.get()}`,
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(res.status, data.error ?? 'Could not upload slide image');
      updateSlide({ imageUrl: data.url });
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const verseKeyFor = (s: DeckSlide) =>
    s.layout === 'scripture' && s.verseRef ? `${s.verseRef.trim()}::${(s.translations ?? ['ceb1917', 'kjv']).join(',')}` : '';

  return (
    <div className="space-y-4">
      {/* Top Presenter Ribbon */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div ref={addRef} className="relative">
            <button type="button" className="btn h-9 px-3.5 text-xs" onClick={() => setAddOpen((v) => !v)}>
              + New slide
            </button>
            {addOpen && (
              <div className="glass-strong absolute top-full left-0 z-40 mt-2 w-72 rounded-2xl p-2 shadow-2xl">
                <p className="px-2 py-1 font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">
                  Choose slide layout
                </p>
                <div className="mt-1 space-y-0.5">
                  {DECK_LAYOUT_META.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addSlide(item.id)}
                      className="flex w-full flex-col rounded-xl px-2.5 py-2 text-left transition hover:bg-subtle"
                    >
                      <span className="text-sm font-semibold text-ink">{item.label}</span>
                      <span className="text-xs text-muted">{item.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button type="button" className="btn-ghost h-9 min-h-9 px-3 text-xs" disabled={!active} onClick={duplicateSlide}>
            Duplicate
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Move slide up"
            disabled={activeIdx === 0}
            onClick={() => moveSlide(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Move slide down"
            disabled={activeIdx >= slides.length - 1}
            onClick={() => moveSlide(1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="btn-ghost h-9 min-h-9 px-3 text-xs text-live"
            disabled={slides.length <= 1}
            onClick={removeSlide}
          >
            Delete
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-subtle px-3 py-1 font-mono text-[11px] font-medium text-muted">
            {slides.length} {slides.length === 1 ? 'slide' : 'slides'}
          </span>
          <button type="button" className="btn-ghost h-9 min-h-9 px-3 text-xs" disabled={!active} onClick={() => setPresentOpen(true)}>
            Present preview
          </button>
        </div>
      </div>

      {/* Main PowerPoint 2-Column Workspace: Filmstrip + Active Stage Canvas */}
      <div className="grid items-start gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        {/* Left: Slide Filmstrip Sorter */}
        <aside className="card max-h-[540px] space-y-2.5 overflow-y-auto p-3 sm:p-3.5" aria-label="Slide deck">
          <div className="flex items-center justify-between px-1">
            <span className="section-label">Slides</span>
            <span className="font-mono text-[10px] text-faint">Click to edit</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">
            {slides.map((s, i) => {
              const selectedSlide = i === activeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelected(i)}
                  className={`group flex flex-col gap-1.5 rounded-2xl p-1.5 text-left transition ${
                    selectedSlide
                      ? 'bg-accent-soft ring-2 ring-accent'
                      : 'hover:bg-subtle'
                  }`}
                >
                  <DeckSlidePreview slide={s} verseSlides={verseCache[verseKeyFor(s)]} />
                  <div className="flex items-center justify-between px-1">
                    <span className={`font-mono text-[11px] font-bold tabular-nums ${selectedSlide ? 'text-accent-ink' : 'text-muted'}`}>
                      {String(i + 1).padStart(2, '0')} · {DECK_LAYOUT_META.find((l) => l.id === s.layout)?.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Active Stage Canvas + Slide Properties Inspector */}
        {active && (
          <div className="space-y-4">
            <div className="card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-ink">
                    Slide {activeIdx + 1} of {slides.length}
                  </span>
                  <div className="w-40">
                    <Select
                      ariaLabel="Slide layout"
                      value={active.layout}
                      onChange={(nextLayout) => updateSlide({ layout: nextLayout as DeckSlideLayout })}
                      options={DECK_LAYOUT_META.map((l) => ({ value: l.id, label: l.label }))}
                      buttonClassName="min-h-8 py-1 text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Slide backdrop swatches + alignment */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl bg-subtle p-1">
                    {DECK_BACKGROUNDS.map((bgOpt) => {
                      const activeBg = (active.background ?? '') === (bgOpt.background ?? '');
                      return (
                        <button
                          key={bgOpt.id}
                          type="button"
                          title={bgOpt.label}
                          aria-label={`Backdrop: ${bgOpt.label}`}
                          onClick={() => updateSlide({ background: bgOpt.background, textColor: bgOpt.textColor })}
                          className={`size-5 rounded-full transition ${
                            activeBg ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ background: bgOpt.swatch }}
                        />
                      );
                    })}
                  </div>

                  {active.layout !== 'image' && active.layout !== 'two-column' && active.layout !== 'scripture' && (
                    <div className="inline-flex rounded-xl bg-subtle p-0.5 text-xs font-semibold">
                      {(['left', 'center'] as const).map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => updateSlide({ align: a })}
                          className={`rounded-lg px-2.5 py-1 capitalize transition ${
                            (active.align ?? (active.layout === 'title' || active.layout === 'quote' ? 'center' : 'left')) === a
                              ? 'bg-accent text-white shadow-xs'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Large 16:9 Live Preview */}
              <DeckSlidePreview slide={active} verseSlides={verseCache[verseKeyFor(active)]} className="shadow-md" />
            </div>

            {/* Context-aware Slide Content Editor */}
            <div className="card space-y-4">
              {active.layout === 'title' && (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="slide-title">Main headline</label>
                    <input
                      id="slide-title"
                      className="field"
                      value={active.title ?? ''}
                      onChange={(e) => updateSlide({ title: e.target.value })}
                      placeholder="Sermon title"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="slide-sub">Eyebrow / Series label</label>
                    <input
                      id="slide-sub"
                      className="field"
                      value={active.subtitle ?? ''}
                      onChange={(e) => updateSlide({ subtitle: e.target.value })}
                      placeholder="e.g. Sunday Series · Week 2"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="slide-body">Speaker / Subtitle</label>
                    <input
                      id="slide-body"
                      className="field"
                      value={active.body ?? ''}
                      onChange={(e) => updateSlide({ body: e.target.value })}
                      placeholder="Pastor name or subtitle"
                    />
                  </div>
                </div>
              )}

              {active.layout === 'content' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="label" htmlFor="content-title">Slide heading</label>
                    <input
                      id="content-title"
                      className="field"
                      value={active.title ?? ''}
                      onChange={(e) => updateSlide({ title: e.target.value })}
                      placeholder="e.g. 1. Faith grows in quiet obedience"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="content-body">Summary paragraph (optional)</label>
                    <textarea
                      id="content-body"
                      rows={2}
                      className="field"
                      value={active.body ?? ''}
                      onChange={(e) => updateSlide({ body: e.target.value })}
                      placeholder="Short supporting explanation…"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="label mb-0">Bullet points</span>
                      <button
                        type="button"
                        className="text-xs font-semibold text-accent-ink hover:underline"
                        onClick={() => updateSlide({ bullets: [...(active.bullets ?? []), ''] })}
                      >
                        + Add bullet
                      </button>
                    </div>
                    {(active.bullets ?? []).map((b, bi) => (
                      <div key={bi} className="flex gap-2">
                        <input
                          className="field"
                          aria-label={`Bullet ${bi + 1}`}
                          value={b}
                          onChange={(e) =>
                            updateSlide({
                              bullets: (active.bullets ?? []).map((item, j) => (j === bi ? e.target.value : item)),
                            })
                          }
                          placeholder={`Bullet point ${bi + 1}`}
                        />
                        <button
                          type="button"
                          className="btn-ghost px-3 text-xs text-live"
                          onClick={() => updateSlide({ bullets: (active.bullets ?? []).filter((_, j) => j !== bi) })}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {active.layout === 'two-column' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="label" htmlFor="two-sub">Slide banner heading (optional)</label>
                    <input
                      id="two-sub"
                      className="field"
                      value={active.subtitle ?? ''}
                      onChange={(e) => updateSlide({ subtitle: e.target.value })}
                      placeholder="e.g. Old Life vs. New Life in Christ"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 rounded-2xl bg-subtle/60 p-3.5">
                      <label className="label" htmlFor="col1-title">Left column title</label>
                      <input
                        id="col1-title"
                        className="field"
                        value={active.title ?? ''}
                        onChange={(e) => updateSlide({ title: e.target.value })}
                      />
                      <label className="label" htmlFor="col1-body">Left content</label>
                      <textarea
                        id="col1-body"
                        rows={3}
                        className="field"
                        value={active.body ?? ''}
                        onChange={(e) => updateSlide({ body: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2 rounded-2xl bg-subtle/60 p-3.5">
                      <label className="label" htmlFor="col2-title">Right column title</label>
                      <input
                        id="col2-title"
                        className="field"
                        value={active.secondaryTitle ?? ''}
                        onChange={(e) => updateSlide({ secondaryTitle: e.target.value })}
                      />
                      <label className="label" htmlFor="col2-body">Right content</label>
                      <textarea
                        id="col2-body"
                        rows={3}
                        className="field"
                        value={active.secondaryBody ?? ''}
                        onChange={(e) => updateSlide({ secondaryBody: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}

              {active.layout === 'quote' && (
                <div className="space-y-3">
                  <div>
                    <label className="label" htmlFor="quote-text">Quote or highlight statement</label>
                    <textarea
                      id="quote-text"
                      rows={3}
                      className="field"
                      value={active.body ?? ''}
                      onChange={(e) => updateSlide({ body: e.target.value })}
                      placeholder="Write the quote to feature on screen…"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="quote-attr">Author / Reference</label>
                      <input
                        id="quote-attr"
                        className="field"
                        value={active.subtitle ?? ''}
                        onChange={(e) => updateSlide({ subtitle: e.target.value })}
                        placeholder="e.g. C.S. Lewis"
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="quote-label">Optional label</label>
                      <input
                        id="quote-label"
                        className="field"
                        value={active.title ?? ''}
                        onChange={(e) => updateSlide({ title: e.target.value })}
                        placeholder="Key Thought"
                      />
                    </div>
                  </div>
                </div>
              )}

              {active.layout === 'scripture' && (
                <div className="space-y-3">
                  <div>
                    <label className="label" htmlFor="scripture-ref">Bible reference</label>
                    <input
                      id="scripture-ref"
                      className="field"
                      value={active.verseRef ?? ''}
                      onChange={(e) => updateSlide({ verseRef: e.target.value })}
                      placeholder="Juan 3:16 or Roma 8:28-30"
                      autoComplete="off"
                    />
                    <p className="mt-1 text-xs text-muted">
                      Automatically expands across offline Bibles in the Projector Console (up to 2 translations side-by-side).
                    </p>
                  </div>
                  <fieldset className="flex flex-wrap gap-2">
                    <legend className="sr-only">Translations</legend>
                    {TRANSLATION_CODES.map((code) => {
                      const current = active.translations ?? ['ceb1917', 'kjv'];
                      const checked = current.includes(code);
                      const disabled = !checked && current.length >= 2;
                      return (
                        <label
                          key={code}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            checked
                              ? 'border-accent bg-accent-soft text-accent-ink'
                              : disabled
                                ? 'cursor-not-allowed border-line bg-subtle/40 text-faint'
                                : 'bg-subtle text-muted hover:text-ink'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            disabled={disabled}
                            onChange={(e) =>
                              updateSlide({
                                translations: e.target.checked
                                  ? [...current, code]
                                  : current.filter((c) => c !== code),
                              })
                            }
                          />
                          {TRANSLATIONS[code].language} ({TRANSLATIONS[code].label})
                        </label>
                      );
                    })}
                  </fieldset>
                  {available.length > 0 && (
                    <p className="text-xs text-faint">
                      Installed on server: {available.map((t) => TRANSLATIONS[t].label).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {active.layout === 'image' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-dashed border-line-strong bg-subtle/50 p-4">
                    <label className="label" htmlFor="slide-img">Upload slide graphic (PNG, JPG, WebP, SVG)</label>
                    <input
                      id="slide-img"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                      onChange={uploadSlideImage}
                      disabled={uploading}
                      className="block w-full text-sm text-muted file:mr-4 file:rounded-lg file:border file:border-line-strong file:bg-glass-strong file:px-3 py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:bg-subtle"
                    />
                    {uploading && <p className="mt-2 text-xs text-muted">Uploading graphic…</p>}
                    {uploadError && <p className="mt-2 text-xs font-medium text-live">{uploadError}</p>}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="img-cap-title">Overlay caption (optional)</label>
                      <input
                        id="img-cap-title"
                        className="field"
                        value={active.title ?? ''}
                        onChange={(e) => updateSlide({ title: e.target.value })}
                        placeholder="Optional slide caption"
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="img-cap-sub">Caption subtext (optional)</label>
                      <input
                        id="img-cap-sub"
                        className="field"
                        value={active.subtitle ?? ''}
                        onChange={(e) => updateSlide({ subtitle: e.target.value })}
                        placeholder="Verse or note"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Speaker Notes */}
              <div className="border-t border-line pt-3">
                <label className="label" htmlFor="speaker-notes">Presenter notes (only shown to you, not projected)</label>
                <textarea
                  id="speaker-notes"
                  rows={2}
                  className="field text-xs"
                  value={active.notes ?? ''}
                  onChange={(e) => updateSlide({ notes: e.target.value })}
                  placeholder="Add cues for your delivery or timing…"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Presenter Preview Modal */}
      {presentOpen && active && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/95 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Presentation preview"
        >
          <div className="mb-3 flex items-center justify-between text-white">
            <span className="font-mono text-xs text-white/70">
              Slide {activeIdx + 1} / {slides.length} · Arrow keys to navigate · Esc to exit
            </span>
            <button type="button" className="btn-ghost border-white/20 bg-white/10 text-xs text-white hover:bg-white/20" onClick={() => setPresentOpen(false)}>
              Close preview
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="w-full max-w-6xl">
              <DeckSlidePreview slide={active} verseSlides={verseCache[verseKeyFor(active)]} className="border-white/10 shadow-2xl" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              className="btn-ghost border-white/20 bg-white/10 text-xs text-white hover:bg-white/20"
              disabled={activeIdx === 0}
              onClick={() => setSelected((i) => Math.max(i - 1, 0))}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn text-xs"
              disabled={activeIdx >= slides.length - 1}
              onClick={() => setSelected((i) => Math.min(i + 1, slides.length - 1))}
            >
              Next slide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
