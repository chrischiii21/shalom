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
} from '@shalom/shared';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { bridge, type ConsoleBehaviorSettings, type ServiceBundle, type SlideTheme, type Song, type StoreState } from './bridge';
import {
  buildOrder,
  DEFAULT_THEME,
  SLIDE_PRESETS,
  SlideView,
  themeForEntry,
  type EntryThemes,
  type LiveState,
  type OrderItem,
  type Slide,
} from './slides';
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
    <section aria-label={label} className="deck flex min-w-0 flex-col overflow-hidden rounded-lg border">
      <div className={`h-1 ${live ? 'bg-live' : 'bg-ready'}`} />
      <div className="flex items-center justify-between gap-3 px-3 py-1.5">
        <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-bold ${live ? 'text-live' : 'text-ready'}`}>
          <span className={`size-2 rounded-full ${live ? 'bg-live' : 'bg-ready'}`} />
          {live ? 'Live' : 'Preview'}
        </span>
        {info && <span className="truncate text-xs text-muted">{info}</span>}
      </div>
      <div className="bg-black">{children}</div>
    </section>
  );
}

/** Seconds as m:ss, or h:mm:ss past an hour. */
function formatElapsed(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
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
  const [now, setNow] = useState(() => Date.now());
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [entryThemes, setEntryThemes] = useState<EntryThemes>(() => store.entryThemes ?? {});
  const [bgPicker, setBgPicker] = useState<string | null>(null);
  const logo = bundle.church.logoWideUrl || bundle.church.logoSquareUrl;
  const library = store.libraries?.[bundle.church.id] ?? [];

  const previewFirst = behavior.previewFirst;
  const transition = behavior.transition;

  useEffect(() => {
    bridge.loadBibles().then(setBibles);
    bridge.onOutputClosed(() => setOutputOpen(false));
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    return () => {
      clearInterval(tick);
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
    };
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

  /** The entry key (song, sermon, announcements) of the slide at a position, for its background. */
  const keyAt = (pos: Pos) => {
    if (pos === null || 'adhoc' in pos) return undefined;
    let n = pos.slide;
    for (const group of items[pos.item]?.groups ?? []) {
      if (n < group.slides.length) return group.themeKey;
      n -= group.slides.length;
    }
    return undefined;
  };
  const themeAt = (pos: Pos) => themeForEntry(theme, entryThemes, keyAt(pos));
  const setEntryTheme = (key: string, patch: Partial<SlideTheme> | null) => {
    const next = { ...entryThemes };
    if (patch) next[key] = patch;
    else delete next[key];
    setEntryThemes(next);
    void bridge.store.patch({ entryThemes: next });
  };

  const liveSlide = slideAt(live);
  const liveTheme = themeAt(live);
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
      theme: liveTheme,
      logo,
      transition,
      transitionMs: behavior.fadeMs,
    });
  }, [liveSlide, mode, liveTheme, logo, transition, behavior.fadeMs]);

  const goLive = (pos: Pos) => {
    if (pos === null) return;
    setLive(pos);
    setMode('slide');
    setStartedAt((t) => t ?? Date.now());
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
        className={`desk-key flex h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'desk-key-on' : ''}`}
      >
        <span>{label}</span>
        <kbd className="font-mono text-[9px] font-medium opacity-60">{shortcut}</kbd>
      </button>
    );
  };

  const liveInfo = mode === 'slide' ? describe(live) : mode === 'black' ? 'Black screen' : mode === 'logo' ? 'Church logo' : 'Text cleared';
  const previewItem = !atEnd && shownPreview !== null && 'item' in shownPreview ? shownPreview.item : null;
  const elapsed = startedAt === null ? null : Math.max(0, Math.floor((now - startedAt) / 1000));
  const clock = new Date(now);
  const syncedLabel = new Date(bundle.syncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  let index = 0;

  return (
    <div className="desk grid h-full grid-rows-[auto_minmax(0,1fr)_auto]">
      <header className="deck z-20 flex items-center gap-3 border-b px-3 py-2">
        <button type="button" className="btn group h-8 rounded-lg px-2.5 text-xs text-muted hover:text-ink" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Services
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          {bundle.church.logoSquareUrl && (
            <img src={bundle.church.logoSquareUrl} alt="" className="size-6 rounded-md border border-line object-cover" />
          )}
          <span className="truncate text-sm font-semibold text-ink">{bundle.service.title}</span>
          <span className="hidden text-xs text-muted sm:inline">{formatDate(bundle.service.date)}</span>
        </div>

        {changed && (
          <button
            type="button"
            className="ml-2 inline-flex h-7 items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 text-xs font-semibold text-warn transition hover:opacity-90"
            onClick={() => onResync().then(() => setChanged(false))}
          >
            <span className="size-1.5 rounded-full bg-warn" />
            Changed on the server. Sync now
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onOpenStudio} className="btn h-8 rounded-lg px-2.5 text-xs" title="Slide looks, backgrounds and console settings">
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
            className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
              outputOpen ? 'border-live bg-live text-white' : 'btn'
            }`}
          >
            <span className={`size-2 rounded-full ${outputOpen ? 'bg-white' : 'bg-faint'}`} />
            {outputOpen ? 'Projector on' : 'Projector off'}
          </button>
        </div>
      </header>

      <div className="grid min-h-0 grid-cols-[21rem_minmax(0,1fr)] gap-3 p-3">
        <aside className="deck flex min-h-0 flex-col overflow-hidden rounded-lg border">
          <div className="flex border-b border-line px-2" role="tablist" aria-label="Console tools">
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
                className={`-mb-px flex-1 border-b-2 py-2.5 text-xs font-semibold transition ${
                  panel === p ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
                }`}
                onClick={() => setPanel(p)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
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
        <main className="flex min-h-0 flex-col gap-3">
          {/* Monitors with the switcher spine between them */}
          <div className="mx-auto grid w-full max-w-[calc(160vh+11rem)] shrink-0 grid-cols-[minmax(0,1fr)_8.5rem_minmax(0,1fr)] gap-3">
            <Monitor label="PREVIEW" tone="preview" info={atEnd ? 'End of service' : describe(shownPreview)}>
              <SlideView slide={atEnd ? undefined : previewSlide} theme={themeAt(shownPreview)} logo={logo} />
            </Monitor>

            <div className="flex flex-col gap-2" aria-label="Switcher">
              <div className="deck rounded-lg border px-2 py-2 text-center" role="timer" aria-label="Clock">
                <div className="font-mono text-[1.6rem] leading-none font-semibold text-ink tabular-nums">
                  {clock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '')}
                  <span className="ml-0.5 text-xs text-faint">{String(clock.getSeconds()).padStart(2, '0')}</span>
                </div>
                <div className={`mt-1.5 font-mono text-[11px] tabular-nums ${elapsed === null ? 'text-faint' : 'text-live'}`} title="Time since the first slide went live">
                  {elapsed === null ? 'Not started' : `Live ${formatElapsed(elapsed)}`}
                </div>
              </div>

              <button
                type="button"
                title={previewFirst ? 'Take preview live (Enter)' : 'Next slide (→ or Enter)'}
                onClick={take}
                disabled={!previewSlide || atEnd}
                className="desk-take h-12 text-sm"
              >
                {previewFirst ? 'Take' : 'Next'}
                <kbd className="rounded border border-current/30 px-1 font-mono text-[10px] opacity-70">{previewFirst ? '↵' : '→'}</kbd>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" title="Previous slide (←)" onClick={() => goLive(step(live, -1))} className="desk-key h-8 text-xs font-medium">
                  ← Prev
                </button>
                <button type="button" title="Next slide (→)" onClick={() => goLive(step(live, 1))} className="desk-key h-8 text-xs font-medium">
                  Next →
                </button>
              </div>

              <div role="radiogroup" aria-label="Transition" className="grid grid-cols-2 gap-1.5">
                {(['cut', 'fade'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={transition === t}
                    onClick={() => onChangeBehavior({ ...behavior, transition: t })}
                    className={`desk-key h-8 text-xs font-semibold capitalize ${transition === t ? 'desk-key-select' : ''}`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="mt-auto grid grid-cols-3 gap-1.5">
                {overrideBtn('black', 'Black', 'B', 'Black screen (B)')}
                {overrideBtn('clear', 'Clear', 'C', 'Hide text, keep background (C)')}
                {overrideBtn('logo', 'Logo', 'L', logo ? 'Show church logo (L)' : 'Add a logo in church settings', !logo)}
              </div>
            </div>

            <Monitor label="LIVE" tone="live" info={liveInfo}>
              {mode === 'black' ? (
                <div className="slide w-full bg-black" />
              ) : (
                <SlideView slide={mode === 'logo' ? { kind: 'logo' } : mode === 'clear' ? undefined : liveSlide} theme={liveTheme} logo={logo} />
              )}
            </Monitor>
          </div>

          {/* Running order as input tiles */}
          <nav className="deck shrink-0 rounded-lg border" aria-label="Running order">
            <div className="flex items-baseline justify-between px-3 pt-2">
              <h2 className="text-xs font-semibold text-ink">Running order</h2>
              <span className="text-[11px] text-faint">Drag a tile to reorder</span>
            </div>
            <ol className="flex gap-2 overflow-x-auto p-2.5 pt-2">
              {items.map((item, i) => {
                const isSelected = i === selected;
                const isLiveItem = liveItem === i && mode === 'slide';
                const isPreviewItem = previewItem === i;
                const first = flat(item)[0];
                return (
                  <li
                    key={`${item.refId}-${i}`}
                    draggable
                    onDragStart={() => setDragging(i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => drop(i)}
                    onDragEnd={() => setDragging(null)}
                    className={`relative w-40 shrink-0 ${dragging === i ? 'opacity-40' : ''}`}
                  >
                    <button
                      type="button"
                      title="Click to show its slides. Drag to reorder."
                      onClick={() => setSelected(i)}
                      className={`tile block w-full cursor-grab overflow-hidden rounded-md text-left ${isSelected ? 'tile-selected' : ''}`}
                    >
                      <span
                        className={`block h-1 ${isLiveItem ? 'bg-live' : isPreviewItem ? 'bg-ready' : 'bg-transparent'}`}
                        aria-label={isLiveItem ? 'Live' : isPreviewItem ? 'In preview' : undefined}
                      />
                      <span className="block bg-black">
                        {first ? (
                          <SlideView slide={first} theme={themeForEntry(theme, entryThemes, item.groups[0]?.themeKey)} logo={logo} animateVideo={false} />
                        ) : (
                          <span className="slide flex w-full items-center justify-center text-[11px] text-white/50">No slides</span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 px-2 py-1.5">
                        <span className="font-mono text-[11px] font-semibold text-faint tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-ink">{item.kind === 'lineup' ? 'Worship' : item.title}</span>
                          <span className={`flex items-center gap-1 truncate text-[11px] ${item.kind === 'song' ? 'font-semibold text-accent-ink' : 'text-muted'}`}>
                            <OrderKindIcon kind={item.kind} className="size-3 shrink-0" />
                            <span className="truncate">{item.kind === 'song' ? 'Requested' : KIND_LABEL[item.kind]}</span>
                          </span>
                        </span>
                      </span>
                    </button>
                    {item.kind === 'song' && (
                      <button
                        type="button"
                        aria-label="Remove from order"
                        title="Remove from order"
                        onClick={() => removeSong(i)}
                        className="absolute top-2 right-1 flex size-5 items-center justify-center rounded bg-black/60 text-white/80 transition hover:bg-live hover:text-white"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="size-3" aria-hidden="true">
                          <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </li>
                );
              })}
              {items.length === 0 && <li className="px-3 py-6 text-xs text-muted">Nothing is planned for this service yet.</li>}
            </ol>
          </nav>

          {/* Slides of the selected item */}
          <section className="deck min-h-0 flex-1 overflow-y-auto rounded-lg border px-3 pt-2.5 pb-5" aria-label="Slides">
            {current ? (
              current.groups.map((group, g) => {
                const groupTheme = themeForEntry(theme, entryThemes, group.themeKey);
                const own = group.themeKey ? entryThemes[group.themeKey] : undefined;
                const pickerOpen = group.themeKey !== undefined && bgPicker === group.themeKey;
                return (
                <section key={g} className="mb-5 last:mb-0">
                  <div className="mb-2 flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-ink">{group.heading}</h3>
                    <span className="text-[11px] text-faint tabular-nums">
                      {group.slides.length} {group.slides.length === 1 ? 'slide' : 'slides'}
                    </span>
                    {group.themeKey && (
                      <button
                        type="button"
                        aria-expanded={pickerOpen}
                        onClick={() => setBgPicker(pickerOpen ? null : group.themeKey!)}
                        title={`Choose a background for ${group.heading}`}
                        className={`desk-key ml-auto inline-flex h-7 items-center gap-2 pr-2.5 pl-1 text-[11px] font-medium ${pickerOpen ? 'desk-key-select' : ''}`}
                      >
                        <span className="block w-8 overflow-hidden rounded-sm">
                          <SlideView theme={groupTheme} animateVideo={false} />
                        </span>
                        {own ? 'Own background' : 'Service background'}
                      </button>
                    )}
                  </div>
                  {pickerOpen && group.themeKey && (
                    <BackgroundPicker
                      theme={theme}
                      own={own}
                      media={store.mediaLibrary ?? []}
                      onPick={(patch) => setEntryTheme(group.themeKey!, patch)}
                      onImport={onOpenStudio}
                    />
                  )}
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-2.5">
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
                          className={`tile group overflow-hidden rounded-md text-left ${isLive ? 'tile-live' : isPreview ? 'tile-preview' : ''}`}
                          onClick={() => pick({ item: selected, slide: position })}
                          onDoubleClick={() => goLive({ item: selected, slide: position })}
                          aria-label={`Slide ${position + 1}`}
                        >
                          <span className={`block h-1 ${isLive ? 'bg-live' : isPreview ? 'bg-ready' : 'bg-transparent'}`} />
                          <span className="block bg-black">
                            <SlideView slide={slide} theme={groupTheme} logo={logo} animateVideo={false} />
                          </span>
                          <span className="flex items-center gap-1.5 px-2 py-1 text-xs">
                            <span className="font-mono text-[11px] font-semibold text-faint tabular-nums">{position + 1}</span>
                            <span className={`min-w-0 flex-1 truncate ${isLive ? 'font-semibold text-live' : isPreview ? 'font-medium text-ready' : 'text-muted'}`}>
                              {name}
                            </span>
                            {isLive && <span className="text-[10px] font-bold text-live">Live</span>}
                            {!isLive && isPreview && <span className="text-[10px] font-bold text-ready">Next</span>}
                          </span>
                        </button>
                      );
                    })}
                    {group.slides.length === 0 && <p className="text-sm text-muted">No slides in this group.</p>}
                  </div>
                </section>
                );
              })
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-muted">Pick a tile in the running order to see its slides.</p>
              </div>
            )}
          </section>
        </main>
      </div>

      <footer className="deck flex items-center gap-4 border-t px-3 py-1.5 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${online ? 'bg-ready' : 'bg-warn'}`} />
          {online ? 'Online' : 'Offline. Running from this laptop'}
        </span>
        <span>Synced {syncedLabel}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${outputOpen ? 'bg-live' : 'bg-faint'}`} />
          {outputOpen ? 'Projector output on' : 'Projector output off'}
        </span>
        <span className="ml-auto hidden items-center gap-3 lg:inline-flex">
          <span><kbd className="kbd">← →</kbd> Move</span>
          <span><kbd className="kbd">Enter</kbd> {previewFirst ? 'Take' : 'Next'}</span>
          <span><kbd className="kbd">B</kbd> Black</span>
          <span><kbd className="kbd">C</kbd> Clear</span>
          <span><kbd className="kbd">L</kbd> Logo</span>
        </span>
      </footer>
    </div>
  );
}

/** Backgrounds for one entry: the service look, a preset, or an imported image or video. */
function BackgroundPicker({
  theme,
  own,
  media,
  onPick,
  onImport,
}: {
  theme: SlideTheme;
  own: Partial<SlideTheme> | undefined;
  media: { id: string; name: string; kind: 'image' | 'video'; url: string }[];
  onPick: (patch: Partial<SlideTheme> | null) => void;
  onImport: () => void;
}) {
  const choices: { id: string; name: string; patch: Partial<SlideTheme> | null }[] = [
    { id: 'service', name: 'Same as service', patch: null },
    ...SLIDE_PRESETS.map((p) => ({ id: `preset:${p.id}`, name: p.name, patch: p.patch })),
    ...media.map((m) => ({
      id: `media:${m.id}`,
      name: m.name,
      patch: { presetId: undefined, backgroundType: m.kind, background: m.url } satisfies Partial<SlideTheme>,
    })),
  ];
  const isChosen = (patch: Partial<SlideTheme> | null) =>
    patch === null ? !own : own?.background === patch.background && own?.backgroundType === patch.backgroundType;

  return (
    <div className="mb-3 rounded-md border border-line p-2.5" role="radiogroup" aria-label="Background">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
        {choices.map((choice) => {
          const chosen = isChosen(choice.patch);
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => onPick(choice.patch)}
              className={`tile overflow-hidden rounded-md text-left ${chosen ? 'tile-selected' : ''}`}
            >
              <span className="block bg-black">
                <SlideView
                  slide={{ kind: 'lyrics', label: '', lines: ['Aa'] }}
                  theme={choice.patch ? { ...theme, ...choice.patch } : theme}
                  animateVideo={false}
                />
              </span>
              <span className="block truncate px-1.5 py-1 text-[11px] text-muted">{choice.name}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-faint">
        Saved on this laptop for every service.{' '}
        <button type="button" onClick={onImport} className="font-medium text-ink underline-offset-2 hover:underline">
          Import an image or video
        </button>
      </p>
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
