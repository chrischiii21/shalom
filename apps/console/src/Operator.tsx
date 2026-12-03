import {
  bookName,
  buildVerseSlides,
  findBook,
  formatRef,
  lookupRef,
  parseRef,
  searchText,
  TRANSLATION_LANGUAGE,
  TRANSLATIONS,
  verseOfTheDay,
  type BibleData,
  type BibleRef,
  type TranslationCode,
} from '@setflow/shared';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { bridge, type ConsoleBehaviorSettings, type ServiceBundle, type SlideTheme, type Song, type StoreState } from './bridge';
import { buildOrder, DEFAULT_THEME, SLIDE_PRESETS, SlideView, type LiveState, type OrderItem, type Slide } from './slides';
import { ConsoleThemeToggle, useConsoleTheme } from './theme';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** A slide position: a slide of an order item, or an ad-hoc slide from Bible search. */
type Pos = { item: number; slide: number } | { adhoc: Slide } | null;

const KIND_LABEL: Record<OrderItem['kind'], string> = {
  lineup: 'Worship',
  sermon: 'Sermon',
  announcement: 'Announcements',
  song: 'Requested song',
};

function OrderKindIcon({ kind, className = 'size-3.5' }: { kind: OrderItem['kind']; className?: string }) {
  if (kind === 'lineup' || kind === 'song') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  if (kind === 'sermon') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M8 21h8M12 18v3" />
    </svg>
  );
}

function Monitor({
  label,
  tone,
  info,
  children,
}: {
  label: string;
  tone: 'preview' | 'live';
  info?: string;
  children: ReactNode;
}) {
  const live = tone === 'live';
  return (
    <section
      aria-label={label}
      className={`glass flex min-w-0 flex-col overflow-hidden rounded-2xl transition ${live ? 'ring-1 ring-live/45' : ''}`}
    >
      <div className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 ${live ? 'border-live/25 bg-live-soft' : 'border-line bg-subtle/40'}`}>
        <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.14em] ${live ? 'text-live' : 'text-ready'}`}>
          <span className={`size-2 rounded-full ${live ? 'bg-live' : 'bg-ready'}`} />
          {label}
        </span>
        {info && <span className="truncate font-mono text-[11px] text-muted">{info}</span>}
      </div>
      <div className="bg-black p-1">
        <div className="overflow-hidden rounded-[8px]">{children}</div>
      </div>
    </section>
  );
}

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl px-2.5 py-2 transition hover:bg-subtle">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
          checked ? 'border-accent bg-accent' : 'border-line-strong bg-subtle'
        }`}
      >
        <span
          className={`inline-block size-3.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}

export function Operator({
  store,
  bundle,
  theme,
  behavior,
  onChangeTheme,
  onChangeBehavior,
  onOpenStudio,
  onBack,
  onResync,
  onSyncSongs,
}: {
  store: StoreState;
  bundle: ServiceBundle;
  theme: SlideTheme;
  behavior: ConsoleBehaviorSettings;
  onChangeTheme: (next: SlideTheme) => void;
  onChangeBehavior: (next: ConsoleBehaviorSettings) => void;
  onOpenStudio: () => void;
  onBack: () => void;
  onResync: () => Promise<void>;
  onSyncSongs: () => Promise<{ ok: boolean; error?: string }>;
}) {
  const [bibles, setBibles] = useState<BibleData[]>([]);
  const [selected, setSelected] = useState(0);
  const [live, setLive] = useState<Pos>(null);
  const [preview, setPreview] = useState<Pos>(null);
  const [mode, setMode] = useState<LiveState['mode']>('clear');
  const [outputOpen, setOutputOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const [panel, setPanel] = useState<'songs' | 'bible' | 'announcements' | 'theme'>('songs');
  const [order, setOrder] = useState(bundle.service.order);
  const logo = bundle.church.logoWideUrl || bundle.church.logoSquareUrl;
  const library = store.libraries?.[bundle.church.id] ?? [];

  const previewFirst = behavior.previewFirst;
  const transition = behavior.transition;

  useEffect(() => {
    bridge.loadBibles().then(setBibles);
    bridge.onOutputClosed(() => setOutputOpen(false));
  }, []);

  const items = useMemo(
    () => buildOrder({ ...bundle, service: { ...bundle.service, order } }, bibles, library),
    [bundle, order, bibles, library],
  );
  const flat = (item: OrderItem | undefined) => item?.groups.flatMap((g) => g.slides) ?? [];
  const slideAt = (pos: Pos) => (pos === null ? undefined : 'adhoc' in pos ? pos.adhoc : flat(items[pos.item])[pos.slide]);

  /** One slide forward or back, rolling into the next or previous item. */
  const step = (pos: Pos, by: 1 | -1): Pos => {
    if (pos === null || 'adhoc' in pos) return flat(items[selected]).length ? { item: selected, slide: 0 } : pos;
    const slide = pos.slide + by;
    if (slide >= 0 && slide < flat(items[pos.item]).length) return { ...pos, slide };
    for (let item = pos.item + by; item >= 0 && item < items.length; item += by) {
      const count = flat(items[item]).length;
      if (count) return { item, slide: by > 0 ? 0 : count - 1 };
    }
    return pos;
  };

  const liveSlide = slideAt(live);
  const shownPreview: Pos = previewFirst
    ? preview
    : live && 'item' in live
      ? step(live, 1)
      : flat(items[selected]).length
        ? { item: selected, slide: 0 }
        : null;
  const previewSlide = slideAt(shownPreview);
  const atEnd =
    !previewFirst &&
    live !== null &&
    'item' in live &&
    shownPreview !== null &&
    'item' in shownPreview &&
    shownPreview.item === live.item &&
    shownPreview.slide === live.slide;

  useEffect(() => {
    bridge.live.set({
      mode: liveSlide || mode !== 'slide' ? mode : 'clear',
      slide: liveSlide,
      theme,
      logo,
      transition,
      transitionMs: behavior.fadeMs,
    });
  }, [liveSlide, mode, theme, logo, transition, behavior.fadeMs]);

  const goLive = (pos: Pos) => {
    if (pos === null) return;
    setLive(pos);
    setMode('slide');
    if (pos && 'item' in pos) setSelected(pos.item);
  };
  const pick = (pos: Pos) => (previewFirst ? setPreview(pos) : goLive(pos));
  const take = () => {
    if (!previewFirst) return goLive(shownPreview);
    goLive(preview);
    setPreview(step(preview, 1));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (key === 'b') setMode((m) => (m === 'black' ? 'slide' : 'black'));
      else if (key === 'c') setMode((m) => (m === 'clear' ? 'slide' : 'clear'));
      else if (key === 'l') setMode((m) => (m === 'logo' ? 'slide' : 'logo'));
      else if (key === 'enter') {
        e.preventDefault();
        take();
      } else if (['arrowright', 'arrowdown', 'arrowleft', 'arrowup', ' ', 'pagedown', 'pageup'].includes(key)) {
        e.preventDefault();
        goLive(step(live, ['arrowleft', 'arrowup', 'pageup'].includes(key) ? -1 : 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    setOrder((prev) => {
      const requested = prev.filter((o) => o.kind === 'song');
      return [...bundle.service.order, ...requested];
    });
  }, [bundle.service.order]);

  useEffect(() => {
    const check = async () => {
      const [serviceRes] = await Promise.all([
        bridge.api<{ changedAt: string }>(`/churches/${bundle.church.id}/services/${bundle.service.id}`),
        onSyncSongs(),
      ]);
      if (serviceRes.ok && serviceRes.data && serviceRes.data.changedAt > bundle.changedAt) {
        setChanged(true);
        await onResync().then(() => setChanged(false)).catch(() => {});
      }
    };
    void check();
    const timer = setInterval(check, 15_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') void check();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [bundle.church.id, bundle.service.id, bundle.changedAt]);

  useEffect(() => {
    if (panel === 'songs') void onSyncSongs();
  }, [panel, bundle.church.id]);

  const [dragging, setDragging] = useState<number | null>(null);
  const drop = (to: number) => {
    if (dragging === null || dragging === to) return;
    const next = [...order];
    const [moved] = next.splice(dragging, 1);
    next.splice(to, 0, moved!);
    saveOrder(next);
    setLive(null);
    setPreview(null);
    setSelected(to);
  };

  const saveOrder = (next: typeof order) => {
    setOrder(next);
    void bridge.store.patch({ services: { ...store.services, [bundle.service.id]: { ...bundle, service: { ...bundle.service, order: next } } } });
    void bridge.api(`/churches/${bundle.church.id}/services/${bundle.service.id}/order`, {
      method: 'PUT',
      body: { order: next.filter((o) => o.kind !== 'song') },
    });
  };

  const addSong = (song: Song) => {
    const at = Math.min(selected + 1, order.length);
    saveOrder([...order.slice(0, at), { kind: 'song', refId: song.id }, ...order.slice(at)]);
    setSelected(at);
    setLive((l) => (l && 'item' in l && l.item >= at ? { ...l, item: l.item + 1 } : l));
    setPreview(null);
  };
  const removeSong = (i: number) => {
    saveOrder(order.filter((_, j) => j !== i));
    setLive((l) => (l && 'item' in l ? (l.item === i ? null : l.item > i ? { ...l, item: l.item - 1 } : l) : l));
    setPreview(null);
    setSelected((s) => Math.max(0, s > i ? s - 1 : s === i ? i - 1 : s));
  };

  const current = items[selected];
  const liveItem = live && 'item' in live ? live.item : null;
  const describe = (pos: Pos) => {
    if (pos === null) return undefined;
    if ('adhoc' in pos) return pos.adhoc.kind === 'verse' ? pos.adhoc.verse.ref : 'Bible';
    let n = pos.slide;
    for (const group of items[pos.item]?.groups ?? []) {
      if (n < group.slides.length) {
        const s = group.slides[n];
        return `${group.heading}${s?.kind === 'lyrics' ? ` · ${s.label}` : ''}`;
      }
      n -= group.slides.length;
    }
    return undefined;
  };

  const overrideBtn = (value: LiveState['mode'], label: string, shortcut: string, hint: string, disabled = false) => {
    const active = mode === value;
    return (
      <button
        type="button"
        disabled={disabled}
        title={hint}
        aria-pressed={active}
        onClick={() => setMode(active ? 'slide' : value)}
        className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition disabled:pointer-events-none disabled:opacity-35 ${
          active
            ? 'border-ink bg-ink text-surface shadow-xs'
            : 'border-line bg-subtle/60 text-muted hover:bg-subtle hover:text-ink'
        }`}
      >
        <span>{label}</span>
        <kbd className={`rounded px-1 font-mono text-[10px] ${active ? 'bg-surface/20 text-surface' : 'bg-canvas/70 text-faint'}`}>
          {shortcut}
        </kbd>
      </button>
    );
  };

  let index = 0;

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)]">
      {/* Frosted Broadcast Header */}
      <header className="glass-panel z-20 flex items-center gap-3 border-b border-line px-4 py-2.5">
        <button type="button" className="btn group h-8 rounded-xl px-2.5 text-xs text-muted hover:text-ink" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Services
        </button>

        <div className="h-4 w-px bg-line" />

        <div className="flex min-w-0 items-center gap-2.5">
          {bundle.church.logoSquareUrl && (
            <img src={bundle.church.logoSquareUrl} alt="" className="size-6 rounded-lg border border-line object-cover" />
          )}
          <span className="truncate text-sm font-semibold text-ink">{bundle.service.title}</span>
          <span className="hidden rounded-lg bg-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted sm:inline">
            {formatDate(bundle.service.date)}
          </span>
        </div>

        {changed && (
          <button
            type="button"
            className="ml-2 inline-flex h-8 items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 text-xs font-semibold text-warn transition hover:opacity-90"
            onClick={() => onResync().then(() => setChanged(false))}
          >
            <span className="size-1.5 rounded-full bg-warn" />
            Updated on server · Sync now
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onOpenStudio} className="btn h-8 px-2.5 text-xs" title="Unified console settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.78 1 1.41 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            <span className="hidden md:inline">Studio Settings</span>
          </button>
          <ConsoleThemeToggle />
          <button
            type="button"
            aria-pressed={outputOpen}
            onClick={() =>
              outputOpen ? bridge.output.close().then(() => setOutputOpen(false)) : bridge.output.open().then(() => setOutputOpen(true))
            }
            className={`inline-flex h-8 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition ${
              outputOpen ? 'border-live/45 bg-live-soft text-live shadow-xs' : 'glass-strong text-ink hover:bg-subtle'
            }`}
          >
            <span className={`size-2 rounded-full ${outputOpen ? 'animate-pulse bg-live' : 'bg-faint'}`} />
            {outputOpen ? 'Projector on' : 'Projector off'}
          </button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <div className="grid min-h-0 grid-cols-[15.5rem_minmax(0,1fr)_22.5rem]">
        {/* Left Rail: Running Order */}
        <nav className="glass-panel flex min-h-0 flex-col border-r border-line" aria-label="Running order">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Running order</h2>
            <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted tabular-nums">
              {items.length}
            </span>
          </div>
          <ol className="flex-1 space-y-1 overflow-y-auto p-2.5">
            {items.map((item, i) => {
              const isSelected = i === selected;
              const isLiveItem = liveItem === i;
              return (
                <li
                  key={`${item.refId}-${i}`}
                  draggable
                  onDragStart={() => setDragging(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => drop(i)}
                  onDragEnd={() => setDragging(null)}
                >
                  <button
                    type="button"
                    title="Drag to reorder"
                    className={`group flex w-full cursor-grab items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition ${
                      isSelected ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-subtle hover:text-ink'
                    }`}
                    onClick={() => setSelected(i)}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold tabular-nums ${
                        isSelected ? 'bg-accent text-white' : 'bg-subtle text-faint'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium leading-snug">{item.kind === 'lineup' ? 'Worship' : item.title}</span>
                      <span className={`mt-0.5 flex items-center gap-1 truncate text-[11px] ${item.kind === 'song' ? 'font-semibold text-accent-ink' : 'text-faint'}`}>
                        <OrderKindIcon kind={item.kind} className="size-3 shrink-0" />
                        <span className="truncate">
                          {item.kind === 'song' ? 'Requested' : item.groups.map((g) => g.heading).join(', ') || KIND_LABEL[item.kind]}
                        </span>
                      </span>
                    </span>
                    {isLiveItem && <span className="size-2 shrink-0 rounded-full bg-live" aria-label="Live" />}
                  </button>
                  {item.kind === 'song' && isSelected && (
                    <button type="button" className="mt-1 ml-11 text-[11px] font-medium text-muted hover:text-live" onClick={() => removeSong(i)}>
                      Remove from order
                    </button>
                  )}
                </li>
              );
            })}
            {items.length === 0 && <li className="px-3 py-6 text-center text-xs text-muted">Nothing planned yet.</li>}
          </ol>
        </nav>

        {/* Center Stage: Monitors + Floating Glass Transport + Slide Matrix */}
        <main className="flex min-h-0 flex-col">
          <div className="grid grid-cols-2 gap-4 px-5 pt-4 pb-3">
            <Monitor label="PREVIEW" tone="preview" info={atEnd ? 'End of service' : describe(shownPreview)}>
              <SlideView slide={atEnd ? undefined : previewSlide} theme={theme} logo={logo} />
            </Monitor>
            <Monitor
              label="LIVE"
              tone="live"
              info={mode === 'slide' ? describe(live) : mode === 'black' ? 'Blackout' : mode === 'logo' ? 'Church logo' : 'Text cleared'}
            >
              {mode === 'black' ? (
                <div className="slide w-full bg-black" />
              ) : (
                <SlideView slide={mode === 'logo' ? { kind: 'logo' } : mode === 'clear' ? undefined : liveSlide} theme={theme} logo={logo} />
              )}
            </Monitor>
          </div>

          <div className="px-5 pb-3">
            <div className="glass flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2">
              <div className="flex items-center gap-1.5">
                <button type="button" title="Previous slide (←)" onClick={() => goLive(step(live, -1))} className="btn h-8 px-2.5 text-xs">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                  <span>Prev</span>
                  <kbd className="kbd">←</kbd>
                </button>
                <button
                  type="button"
                  title={previewFirst ? 'Take preview live (Enter)' : 'Next slide (→ or Enter)'}
                  onClick={take}
                  disabled={!previewSlide || atEnd}
                  className="btn-primary h-8 px-3.5 text-xs"
                >
                  <span>{previewFirst ? 'Take live' : 'Next'}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                  <kbd className="rounded bg-white/20 px-1 font-mono text-[10px] text-white">{previewFirst ? '↵' : '→'}</kbd>
                </button>
              </div>

              <div className="mx-1 h-5 w-px bg-line" />

              <div role="radiogroup" aria-label="Transition" className="inline-flex rounded-xl border border-line bg-subtle/70 p-0.5">
                {(['cut', 'fade'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={transition === t}
                    onClick={() => onChangeBehavior({ ...behavior, transition: t })}
                    className={`h-7 rounded-lg px-2.5 text-xs font-medium capitalize transition ${
                      transition === t ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-1.5">
                {overrideBtn('black', 'Black', 'B', 'Black screen (B)')}
                {overrideBtn('clear', 'Clear', 'C', 'Hide text, keep background (C)')}
                {overrideBtn('logo', 'Logo', 'L', logo ? 'Show church logo (L)' : 'Add a logo in church settings', !logo)}
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-6">
            {current ? (
              current.groups.map((group, g) => (
                <section key={g} className="mb-7 last:mb-0">
                  <div className="mb-3 flex items-baseline justify-between border-b border-line pb-1.5">
                    <h3 className="text-sm font-semibold text-ink">{group.heading}</h3>
                    <span className="font-mono text-[11px] text-faint tabular-nums">
                      {group.slides.length} {group.slides.length === 1 ? 'slide' : 'slides'}
                    </span>
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-x-3.5 gap-y-4">
                    {group.slides.map((slide) => {
                      const position = index++;
                      const isLive =
                        mode === 'slide' && live !== null && 'item' in live && live.item === selected && live.slide === position;
                      const isPreview =
                        !atEnd &&
                        shownPreview !== null &&
                        'item' in shownPreview &&
                        shownPreview.item === selected &&
                        shownPreview.slide === position;
                      const name =
                        slide.kind === 'lyrics'
                          ? slide.label
                          : slide.kind === 'verse'
                            ? slide.verse.ref
                            : slide.kind === 'text'
                              ? slide.title || 'Text'
                              : 'Slide';
                      return (
                        <button
                          key={position}
                          type="button"
                          className="group text-left transition hover:-translate-y-0.5 focus:outline-none"
                          onClick={() => pick({ item: selected, slide: position })}
                          onDoubleClick={() => goLive({ item: selected, slide: position })}
                          aria-label={`Slide ${position + 1}`}
                        >
                          <div
                            className={`relative overflow-hidden rounded-xl bg-black ring-2 transition ${
                              isLive ? 'ring-live shadow-lg' : isPreview ? 'ring-ready shadow-md' : 'ring-line group-hover:ring-line-strong'
                            }`}
                          >
                            <SlideView slide={slide} theme={theme} logo={logo} animateVideo={false} />
                            {isLive && (
                              <span className="absolute top-1.5 right-1.5 rounded-md bg-live px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white uppercase shadow-xs">
                                LIVE
                              </span>
                            )}
                            {!isLive && isPreview && (
                              <span className="absolute top-1.5 right-1.5 rounded-md bg-ready px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white uppercase shadow-xs">
                                NEXT
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5 px-0.5 text-xs">
                            <span className="font-mono text-[11px] font-semibold text-faint tabular-nums">{position + 1}</span>
                            <span className={`truncate ${isLive ? 'font-semibold text-live' : isPreview ? 'font-medium text-ready' : 'text-muted'}`}>
                              {name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                    {group.slides.length === 0 && <p className="text-sm text-muted">No slides in this group.</p>}
                  </div>
                </section>
              ))
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-muted">Select an item in the running order.</p>
              </div>
            )}
          </div>
        </main>

        {/* Right: Frosted Inspector Dock */}
        <aside className="glass-panel flex min-h-0 flex-col border-l border-line">
          <div className="border-b border-line p-2.5" role="tablist" aria-label="Console tools">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-subtle p-1">
              {(
                [
                  ['songs', 'Songs'],
                  ['bible', 'Bible'],
                  ['announcements', 'Slides'],
                  ['theme', 'Settings'],
                ] as const
              ).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={panel === p}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    panel === p ? 'bg-accent text-white shadow-xs' : 'text-muted hover:text-ink'
                  }`}
                  onClick={() => setPanel(p)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {panel === 'songs' && (
              <SongSearch
                library={library}
                syncedAt={store.librariesSyncedAt?.[bundle.church.id]}
                inOrder={new Set(order.filter((o) => o.kind === 'song').map((o) => o.refId))}
                onAdd={addSong}
                onSync={onSyncSongs}
              />
            )}
            {panel === 'bible' && (
              <BibleSearch bibles={bibles} theme={theme} logo={logo} onLive={(slide) => pick({ adhoc: slide })} />
            )}
            {panel === 'announcements' && (
              <Announcements bundle={bundle} theme={theme} logo={logo} onSaved={onResync} onPick={(slide) => pick({ adhoc: slide })} />
            )}
            {panel === 'theme' && (
              <QuickUnifiedSettings
                theme={theme}
                behavior={behavior}
                onChangeTheme={onChangeTheme}
                onChangeBehavior={onChangeBehavior}
                onOpenStudio={onOpenStudio}
                logo={logo}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Every lyric line of a song as plain lowercase text, for searching. */
function searchable(song: Song): string {
  return `${song.title}\n${song.artist ?? ''}\n${song.chordPro.replace(/\[[^\]]*\]/g, '').replace(/\{[^}]*\}/g, '')}`.toLowerCase();
}

function SongSearch({
  library,
  syncedAt,
  inOrder,
  onAdd,
  onSync,
}: {
  library: Song[];
  syncedAt?: string;
  inOrder: Set<string>;
  onAdd: (song: Song) => void;
  onSync: () => Promise<{ ok: boolean; error?: string }>;
}) {
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const index = useMemo(() => library.map((song) => ({ song, text: searchable(song) })), [library]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length ? index.filter(({ text }) => words.every((w) => text.includes(w))).map(({ song }) => song) : library;

  const syncNow = async () => {
    setSyncing(true);
    setSyncError(null);
    const res = await onSync();
    setSyncing(false);
    if (!res.ok) setSyncError(res.error ?? 'Could not sync songs.');
  };

  if (library.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">The song library isn&apos;t on this laptop yet. Press Sync songs while online.</p>
        {syncError && <p className="text-xs font-medium text-warn">{syncError}</p>}
        <button type="button" className="btn h-8 px-3 text-xs" disabled={syncing} onClick={syncNow}>
          {syncing ? 'Syncing songs…' : 'Sync songs'}
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="relative">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          className="field pl-10"
          placeholder="Title, artist, or lyric line…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search songs"
          autoFocus
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] text-faint">
          {hits.length} of {library.length} songs · click to insert next
          {syncedAt ? ` · Synced ${new Date(syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </p>
        <button type="button" className="btn h-7 px-2.5 text-[11px]" disabled={syncing} onClick={syncNow}>
          {syncing ? 'Syncing…' : 'Sync songs'}
        </button>
      </div>
      {syncError && <p className="text-xs font-medium text-warn">{syncError}</p>}
      <ul className="space-y-1">
        {hits.slice(0, 100).map((song) => {
          const added = inOrder.has(song.id);
          return (
            <li key={song.id}>
              <button
                type="button"
                onClick={() => onAdd(song)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left text-sm transition hover:border-line hover:bg-glass-strong"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{song.title}</span>
                  {song.artist && <span className="block truncate text-xs text-muted">{song.artist}</span>}
                </span>
                <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] font-semibold text-accent-ink">
                  {song.originalKey}
                </span>
                <span className={`font-mono text-[11px] font-medium ${added ? 'text-ready' : 'text-muted'}`}>
                  {added ? 'Added' : '+ Add'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {hits.length === 0 && (
        <p className="glass rounded-xl p-3 text-xs text-muted">No songs match. Check the spelling, or try a phrase from the chorus.</p>
      )}
    </div>
  );
}

function BibleSearch({
  bibles,
  theme,
  logo,
  onLive,
}: {
  bibles: BibleData[];
  theme: SlideTheme;
  logo?: string;
  onLive: (slide: Slide) => void;
}) {
  const [query, setQuery] = useState('');
  const [codes, setCodes] = useState<TranslationCode[]>(['ceb1917', 'kjv']);
  const [bookIdx, setBookIdx] = useState(0);
  const [chapterNum, setChapterNum] = useState(1);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const chosen = bibles.filter((b) => codes.includes(b.translation));
  const activeBibles = chosen.length ? chosen : bibles.slice(0, 1);
  const primary = activeBibles[0];
  const dailyRef = verseOfTheDay();
  const trimmed = query.trim();
  const ref = trimmed ? parseRef(trimmed) : null;
  const verseSlides = ref && ref.verses.length ? buildVerseSlides(ref, activeBibles) : [];

  const safeBookIdx = primary ? Math.min(bookIdx, Math.max(0, primary.books.length - 1)) : 0;
  const currentBook = primary?.books[safeBookIdx];
  const chapterCount = currentBook?.chapters.length ?? 1;
  const safeChapter = Math.min(Math.max(1, chapterNum), Math.max(1, chapterCount));

  const listedVerses = useMemo(() => {
    if (!primary) return [];
    if (!trimmed) {
      const browsed: BibleRef = { book: safeBookIdx, chapter: safeChapter, verses: [] };
      return lookupRef(primary, browsed).map((v) => ({
        ref: { book: safeBookIdx, chapter: safeChapter, verses: [{ from: v.number, to: v.number }] } satisfies BibleRef,
        text: v.text,
      }));
    }
    if (ref) {
      if (ref.verses.length > 0) return [];
      return lookupRef(primary, ref).map((v) => ({
        ref: { book: ref.book, chapter: ref.chapter, verses: [{ from: v.number, to: v.number }] } satisfies BibleRef,
        text: v.text,
      }));
    }
    const seen = new Set<string>();
    const combined: { ref: BibleRef; text: string }[] = [];
    const pushHit = (item: { ref: BibleRef; text: string }) => {
      const k = `${item.ref.book}:${item.ref.chapter}:${item.ref.verses[0]?.from ?? 0}`;
      if (seen.has(k)) return;
      seen.add(k);
      combined.push(item);
    };
    const bookHit = findBook(trimmed);
    if (bookHit !== null) {
      const chVerses = lookupRef(primary, { book: bookHit, chapter: 1, verses: [] });
      for (const v of chVerses.slice(0, 80)) {
        pushHit({
          ref: { book: bookHit, chapter: 1, verses: [{ from: v.number, to: v.number }] },
          text: v.text,
        });
      }
    }
    for (const hit of searchText(primary, trimmed, 80)) {
      if (combined.length >= 80) break;
      pushHit(hit);
    }
    return combined;
  }, [primary, trimmed, ref, safeBookIdx, safeChapter]);

  if (bibles.length === 0 || !primary) {
    return <p className="text-sm text-muted">No Bible text is installed. See data/bible/README.md.</p>;
  }

  const lang = TRANSLATION_LANGUAGE[primary.translation];
  const refKey = (r: BibleRef) => `${r.book}:${r.chapter}:${r.verses[0]?.from ?? 0}`;
  const projectVerse = (r: BibleRef) => {
    const slides = buildVerseSlides(r, activeBibles);
    if (!slides[0]) return;
    setActiveKey(refKey(r));
    onLive({ kind: 'verse', verse: slides[0] });
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setQuery(formatRef(dailyRef))}
        className="glass flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition hover:border-accent/40"
      >
        <span className="min-w-0">
          <span className="block font-mono text-[10px] font-semibold tracking-wider text-accent-ink uppercase">Daily memory verse</span>
          <span className="block truncate text-xs font-semibold text-ink">{formatRef(dailyRef)}</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-ink">
          Load
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-3" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
      <div className="relative">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <input
          className={`field pl-10 ${query ? 'pr-8' : ''}`}
          placeholder="Juan 3:16, Roma 8:28-30, or filter words…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search the Bible"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear Bible search"
            className="absolute top-1/2 right-2.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-faint transition hover:bg-subtle hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-3.5" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {bibles.map((b) => {
          const active = activeBibles.some((ab) => ab.translation === b.translation);
          return (
            <label
              key={b.translation}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-medium transition ${
                active ? 'border-accent bg-accent-soft text-accent-ink' : 'glass-strong text-muted hover:text-ink'
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={active}
                onChange={(e) => {
                  if (!e.target.checked && activeBibles.length <= 1) return;
                  setCodes(e.target.checked ? [...new Set([...codes, b.translation])] : codes.filter((c) => c !== b.translation));
                }}
              />
              {TRANSLATIONS[b.translation].language}
            </label>
          );
        })}
      </div>

      {!trimmed && (
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <select
            className="field py-1.5 text-xs font-medium"
            aria-label="Bible book"
            value={safeBookIdx}
            onChange={(e) => {
              setBookIdx(Number(e.target.value));
              setChapterNum(1);
            }}
          >
            {primary.books.map((b, idx) => (
              <option key={b.name} value={idx}>
                {bookName(idx, lang)}
              </option>
            ))}
          </select>
          <select
            className="field w-24 py-1.5 text-xs font-medium"
            aria-label="Bible chapter"
            value={safeChapter}
            onChange={(e) => setChapterNum(Number(e.target.value))}
          >
            {Array.from({ length: chapterCount }, (_, i) => i + 1).map((ch) => (
              <option key={ch} value={ch}>
                Ch. {ch}
              </option>
            ))}
          </select>
        </div>
      )}

      {verseSlides.length > 0 && (
        <div className="space-y-2">
          {verseSlides.map((verse, i) => (
            <button
              key={i}
              type="button"
              className="block w-full overflow-hidden rounded-xl border border-line bg-black ring-2 ring-transparent transition hover:ring-accent"
              onClick={() => onLive({ kind: 'verse', verse })}
            >
              <SlideView slide={{ kind: 'verse', verse }} theme={theme} logo={logo} />
            </button>
          ))}
        </div>
      )}

      {ref && ref.verses.length > 0 && verseSlides.length === 0 && (
        <p className="text-xs text-muted">Those verses aren&apos;t in the chosen translations.</p>
      )}

      {listedVerses.length > 0 && (
        <>
          <p className="font-mono text-[11px] text-faint">
            {trimmed
              ? `${listedVerses.length}${listedVerses.length === 80 ? '+' : ''} matching verses · click to project`
              : `${bookName(safeBookIdx, lang)} ${safeChapter} · ${listedVerses.length} verses · click to project`}
          </p>
          <ul className="space-y-1">
            {listedVerses.map((hit) => {
              const key = refKey(hit.ref);
              const isLive = activeKey === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isLive
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'glass-strong border-transparent text-ink hover:border-line hover:bg-subtle'
                    }`}
                    onClick={() => projectVerse(hit.ref)}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-accent-ink">{formatRef(hit.ref, lang)}</span>
                      <span className={`font-mono text-[10px] font-semibold ${isLive ? 'text-ready' : 'text-faint'}`}>
                        {isLive ? 'Projected' : 'Project'}
                      </span>
                    </span>
                    <span className="mt-0.5 block leading-relaxed text-muted">{hit.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {trimmed && (!ref || ref.verses.length === 0) && listedVerses.length === 0 && (
        <p className="glass rounded-xl p-3 text-xs text-muted">
          No verses match &ldquo;{trimmed}&rdquo;. Try another keyword or reference like Juan 3:16.
        </p>
      )}
    </div>
  );
}

function Announcements({
  bundle,
  theme,
  logo,
  onSaved,
  onPick,
}: {
  bundle: ServiceBundle;
  theme: SlideTheme;
  logo?: string;
  onSaved: () => Promise<void>;
  onPick: (slide: Slide) => void;
}) {
  const [slides, setSlides] = useState(
    bundle.announcement?.slides.map((s) => ({ title: s.title ?? '', body: s.body ?? '' })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await bridge.api(`/churches/${bundle.church.id}/services/${bundle.service.id}/announcements`, {
      method: 'PUT',
      body: { slides },
    });
    if (res.ok) await onSaved();
    setError(res.ok ? null : (res.error ?? null));
    setBusy(false);
  };
  const update = (i: number, patch: Partial<{ title: string; body: string }>) =>
    setSlides(slides.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <form onSubmit={save} className="space-y-4">
      {slides.map((slide, i) => (
        <div key={i} className="glass space-y-2.5 rounded-2xl p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-muted">Slide {i + 1}</span>
            <span className="flex gap-3">
              <button
                type="button"
                className="font-medium text-accent-ink hover:underline"
                onClick={() => onPick({ kind: 'text', ...slide })}
                title="Show this slide without saving"
              >
                Preview
              </button>
              <button type="button" className="font-medium text-live hover:underline" onClick={() => setSlides(slides.filter((_, j) => j !== i))}>
                Remove
              </button>
            </span>
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-black">
            <SlideView slide={{ kind: 'text', ...slide }} theme={theme} logo={logo} />
          </div>
          <input className="field" placeholder="Title" value={slide.title} aria-label={`Slide ${i + 1} title`} onChange={(e) => update(i, { title: e.target.value })} />
          <textarea className="field" rows={2} placeholder="Body text" value={slide.body} aria-label={`Slide ${i + 1} text`} onChange={(e) => update(i, { body: e.target.value })} />
        </div>
      ))}
      {slides.length === 0 && (
        <p className="glass rounded-2xl border-dashed px-3 py-6 text-center text-xs text-muted">No announcement slides yet.</p>
      )}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={() => setSlides([...slides, { title: '', body: '' }])}>
          Add slide
        </button>
        <button className="btn-primary flex-1" disabled={busy}>
          {busy ? 'Saving…' : 'Save & sync'}
        </button>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-live/25 bg-live-soft px-3 py-2 text-xs font-medium text-live">
          {error}
        </p>
      )}
      <p className="text-[11px] text-faint">Saving syncs with the server and requires internet.</p>
    </form>
  );
}

/** Quick sidebar view of the unified Console settings, with one-click jump into the full Studio. */
function QuickUnifiedSettings({
  theme,
  behavior,
  onChangeTheme,
  onChangeBehavior,
  onOpenStudio,
  logo,
}: {
  theme: SlideTheme;
  behavior: ConsoleBehaviorSettings;
  onChangeTheme: (next: SlideTheme) => void;
  onChangeBehavior: (next: ConsoleBehaviorSettings) => void;
  onOpenStudio: () => void;
  logo?: string;
}) {
  const { theme: uiTheme, setTheme: setUiTheme } = useConsoleTheme();
  const setT = (patch: Partial<SlideTheme>) => onChangeTheme({ ...theme, ...patch });
  const setB = (patch: Partial<ConsoleBehaviorSettings>) => onChangeBehavior({ ...behavior, ...patch });

  return (
    <div className="space-y-5 text-sm">
      <div className="glass space-y-3 rounded-2xl p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-accent-ink uppercase">Unified console settings</span>
          <button type="button" onClick={onOpenStudio} className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline">
            <span>Open Studio</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-black">
          <SlideView
            slide={{ kind: 'lyrics', label: 'Sample', lines: ['Amazing grace, how sweet the sound', 'That saved a wretch like me'] }}
            theme={theme}
            logo={logo}
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SLIDE_PRESETS.slice(0, 4).map((p) => {
            const active = theme.presetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                title={p.name}
                onClick={() => setT(p.patch)}
                className={`h-7 rounded-lg border transition ${active ? 'ring-2 ring-accent' : 'border-line opacity-80 hover:opacity-100'}`}
                style={{ background: p.patch.background }}
                aria-label={p.name}
              />
            );
          })}
        </div>
        <button type="button" onClick={onOpenStudio} className="btn w-full text-xs">
          Import video/image &amp; all looks
        </button>
      </div>

      <section className="space-y-2">
        <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Console appearance</h3>
        <div role="radiogroup" aria-label="Console theme" className="glass grid grid-cols-2 gap-1.5 rounded-2xl p-1">
          {(['dark', 'light'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={uiTheme === m}
              onClick={() => setUiTheme(m)}
              className={`rounded-xl py-1.5 text-xs font-semibold capitalize transition ${
                uiTheme === m ? 'bg-accent text-white shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              {m} mode
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Typography & layout</h3>
        <div className="glass space-y-2 rounded-2xl p-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
            {(['center', 'lower-third', 'editorial'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setT({ layout: l })}
                className={`rounded-lg py-1 text-[11px] font-semibold capitalize transition ${
                  (theme.layout ?? 'center') === l ? 'glass-strong text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {l === 'lower-third' ? 'Lower 3rd' : l}
              </button>
            ))}
          </div>
          <div>
            <label className="mb-1 flex justify-between text-xs font-medium text-muted" htmlFor="quick-size">
              Text size <span className="font-mono text-ink tabular-nums">{theme.fontSize}px</span>
            </label>
            <input
              id="quick-size"
              type="range"
              min={24}
              max={96}
              value={theme.fontSize}
              onChange={(e) => setT({ fontSize: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <Switch checked={Boolean(theme.glassBackdrop)} onChange={(v) => setT({ glassBackdrop: v })} label="Frosted text plate" />
          <Switch checked={theme.showCornerLogo} onChange={(v) => setT({ showCornerLogo: v })} label="Corner logo" />
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Workflow</h3>
        <div className="glass rounded-2xl p-2">
          <Switch
            checked={behavior.previewFirst}
            onChange={(v) => setB({ previewFirst: v })}
            label="Preview first, then take"
            hint="Clicking a slide loads Preview; Enter puts it live."
          />
        </div>
      </section>

      <section className="glass rounded-2xl p-3.5">
        <h3 className="mb-2 font-mono text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">Shortcuts</h3>
        <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
          <dt className="text-muted">Prev / Next</dt>
          <dd className="text-right font-mono text-ink">← / →</dd>
          <dt className="text-muted">Take / Next</dt>
          <dd className="text-right font-mono text-ink">Enter</dd>
          <dt className="text-muted">Blackout</dt>
          <dd className="text-right font-mono text-ink">B</dd>
          <dt className="text-muted">Clear text</dt>
          <dd className="text-right font-mono text-ink">C</dd>
          <dt className="text-muted">Logo screen</dt>
          <dd className="text-right font-mono text-ink">L</dd>
        </dl>
      </section>
    </div>
  );
}
