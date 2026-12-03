import { useState } from 'react';
import type { ConsoleBehaviorSettings, MediaItem, SlideTheme } from './bridge';
import { ConsoleSelect } from './ConsoleSelect';
import { DEFAULT_THEME, SLIDE_PRESETS, SlideView, type Slide } from './slides';
import { useConsoleTheme } from './theme';

const SAMPLE_SLIDES: { id: string; label: string; slide: Slide }[] = [
  {
    id: 'lyrics',
    label: 'Lyrics',
    slide: {
      kind: 'lyrics',
      label: 'Chorus',
      lines: ['Amazing grace, how sweet the sound', 'That saved a wretch like me'],
      footer: 'Amazing Grace · Public Domain',
    },
  },
  {
    id: 'verse',
    label: 'Scripture',
    slide: {
      kind: 'verse',
      verse: {
        ref: 'Juan 3:16',
        texts: [
          {
            translation: 'ceb1917',
            ref: 'Juan 3:16 (Bisaya)',
            text: 'Kay gihigugma pag-ayo sa Dios ang kalibutan nga gihatag niya ang iyang bugtong Anak.',
          },
          {
            translation: 'kjv',
            ref: 'John 3:16 (KJV)',
            text: 'For God so loved the world, that he gave his only begotten Son.',
          },
        ],
      },
    },
  },
  {
    id: 'title',
    label: 'Sermon',
    slide: { kind: 'text', title: 'Walking in Grace', body: 'Pastor Mark · Sunday Morning' },
  },
];

function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}) {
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

/** Unified Settings Studio modal: edits global console theme, imported media backgrounds, & workflow across ALL services. */
export function ConsoleSettingsModal({
  open,
  onClose,
  theme,
  behavior,
  mediaLibrary,
  onChangeTheme,
  onChangeBehavior,
  onImportMedia,
  onRemoveMedia,
  onResetTheme,
  logo,
}: {
  open: boolean;
  onClose: () => void;
  theme: SlideTheme;
  behavior: ConsoleBehaviorSettings;
  mediaLibrary: MediaItem[];
  onChangeTheme: (next: SlideTheme) => void;
  onChangeBehavior: (next: ConsoleBehaviorSettings) => void;
  onImportMedia: () => Promise<void>;
  onRemoveMedia: (id: string) => Promise<void>;
  onResetTheme: () => void;
  logo?: string;
}) {
  const { theme: uiTheme, setTheme: setUiTheme } = useConsoleTheme();
  const [sampleId, setSampleId] = useState('lyrics');
  const [importing, setImporting] = useState(false);

  if (!open) return null;

  const setT = (patch: Partial<SlideTheme>) => onChangeTheme({ ...theme, ...patch });
  const setB = (patch: Partial<ConsoleBehaviorSettings>) => onChangeBehavior({ ...behavior, ...patch });
  const sample = SAMPLE_SLIDES.find((s) => s.id === sampleId) ?? SAMPLE_SLIDES[0]!;
  const isMediaBg = theme.backgroundType === 'image' || theme.backgroundType === 'video';

  const handleImport = async () => {
    setImporting(true);
    try {
      await onImportMedia();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Projector console settings"
    >
      <div className="glass-strong flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-ink">Projector Console Settings</h2>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent-ink uppercase">
                Unified · All services
              </span>
            </div>
            <p className="text-xs text-muted">
              Stage look, imported motion videos &amp; images, typography, and transitions apply globally across every service.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn h-8 text-xs" onClick={onResetTheme}>
              Reset look
            </button>
            <button type="button" className="btn-primary h-8 px-4 text-xs" onClick={onClose}>
              Done
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1.18fr_1fr]">
          {/* Left: Live Stage Preview + Creative Presets + Media Backgrounds */}
          <div className="space-y-6 border-b border-line p-6 lg:border-r lg:border-b-0">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Live stage preview</span>
                <div className="inline-flex rounded-xl bg-subtle p-0.5">
                  {SAMPLE_SLIDES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSampleId(s.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        sampleId === s.id ? 'glass-strong text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-line bg-black shadow-lg">
                <SlideView slide={sample.slide} theme={theme} logo={logo} />
              </div>
            </div>

            {/* Imported Videos & Images Library */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                    Background videos &amp; images
                  </h3>
                  <p className="text-xs text-faint">Imported files are cached locally on this laptop for offline use.</p>
                </div>
                <button type="button" onClick={handleImport} disabled={importing} className="btn-primary h-8 shrink-0 px-3 text-xs">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" x2="12" y1="3" y2="15" />
                  </svg>
                  {importing ? 'Importing…' : 'Import video / image'}
                </button>
              </div>

              {mediaLibrary.length === 0 ? (
                <button
                  type="button"
                  onClick={handleImport}
                  className="glass flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-dashed py-6 text-center transition hover:border-accent/50"
                >
                  <span className="text-xs font-semibold text-ink">No custom backgrounds imported yet</span>
                  <span className="text-[11px] text-muted">Click to import MP4, WebM, MOV motion loops or PNG, JPG, WebP photos</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {mediaLibrary.map((item) => {
                    const active = theme.backgroundType === item.kind && theme.background === item.url;
                    return (
                      <div key={item.id} className="group relative">
                        <button
                          type="button"
                          onClick={() =>
                            setT({
                              presetId: undefined,
                              backgroundType: item.kind,
                              background: item.url,
                              textColor: '#ffffff',
                              textShadow: true,
                              overlayOpacity: theme.overlayOpacity ?? 0.35,
                            })
                          }
                          className={`block w-full overflow-hidden rounded-xl border bg-black text-left transition hover:-translate-y-0.5 ${
                            active ? 'ring-2 ring-accent ring-offset-2 ring-offset-transparent' : 'border-line'
                          }`}
                        >
                          <div className="relative aspect-video w-full overflow-hidden bg-black">
                            {item.kind === 'video' ? (
                              <video
                                src={`${item.url}#t=0.1`}
                                muted
                                playsInline
                                preload="metadata"
                                className="size-full object-cover"
                              />
                            ) : (
                              <img src={item.url} alt={item.name} className="size-full object-cover" />
                            )}
                            <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white uppercase backdrop-blur-xs">
                              {item.kind}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          title={`Remove ${item.name}`}
                          aria-label={`Remove ${item.name}`}
                          onClick={() => void onRemoveMedia(item.id)}
                          className="absolute top-1.5 right-1.5 hidden size-6 items-center justify-center rounded-full bg-black/70 text-xs text-white transition group-hover:flex hover:bg-live"
                        >
                          ×
                        </button>
                        <p className={`mt-1 truncate text-xs font-medium ${active ? 'text-accent-ink' : 'text-ink'}`}>{item.name}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Creative Stage Presets */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                  Creative stage looks
                </h3>
                <span className="text-xs text-faint">Click a look to apply</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {SLIDE_PRESETS.map((preset) => {
                  const active = theme.presetId === preset.id;
                  const previewTheme: SlideTheme = { ...DEFAULT_THEME, ...theme, ...preset.patch };
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setT(preset.patch)}
                      className={`group text-left transition hover:-translate-y-0.5 ${
                        active ? 'ring-2 ring-accent ring-offset-2 ring-offset-transparent' : ''
                      } rounded-xl`}
                    >
                      <div className="overflow-hidden rounded-xl border border-line bg-black shadow-xs">
                        <SlideView
                          slide={{ kind: 'lyrics', label: 'Sample', lines: ['Amazing grace', 'How sweet the sound'] }}
                          theme={previewTheme}
                          animateVideo={false}
                        />
                      </div>
                      <span className={`mt-1.5 block truncate text-xs font-semibold ${active ? 'text-accent-ink' : 'text-ink'}`}>
                        {preset.name}
                      </span>
                      <span className="block truncate text-[10px] text-muted">{preset.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Fine-Tuning, Layout & Booth Behavior */}
          <div className="space-y-6 p-6">
            <section className="space-y-3">
              <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Slide layout &amp; legibility</h3>
              <div className="glass grid grid-cols-3 gap-1 rounded-xl p-1">
                {(
                  [
                    ['center', 'Centered'],
                    ['lower-third', 'Lower third'],
                    ['editorial', 'Editorial'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setT({ layout: value })}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      (theme.layout ?? 'center') === value ? 'bg-accent text-white shadow-xs' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="glass space-y-1 rounded-2xl p-2">
                {isMediaBg && (
                  <div className="px-2.5 pt-2 pb-1">
                    <label className="mb-1 flex justify-between text-xs font-medium text-ink" htmlFor="studio-dimmer">
                      Background dimmer
                      <span className="font-mono text-muted tabular-nums">{Math.round((theme.overlayOpacity ?? 0.35) * 100)}%</span>
                    </label>
                    <input
                      id="studio-dimmer"
                      type="range"
                      min={0}
                      max={80}
                      value={Math.round((theme.overlayOpacity ?? 0.35) * 100)}
                      onChange={(e) => setT({ overlayOpacity: Number(e.target.value) / 100 })}
                      className="w-full"
                    />
                  </div>
                )}
                <Switch
                  checked={Boolean(theme.glassBackdrop)}
                  onChange={(v) => setT({ glassBackdrop: v })}
                  label="Frosted text plate"
                  hint="Adds a blurred backdrop behind lyrics & scripture"
                />
                <Switch
                  checked={theme.textShadow ?? true}
                  onChange={(v) => setT({ textShadow: v })}
                  label="Broadcast text shadow"
                  hint="Boosts legibility from the back row"
                />
                <Switch
                  checked={theme.showCornerLogo}
                  onChange={(v) => setT({ showCornerLogo: v })}
                  label="Corner church logo"
                  hint="Displays church mark on lyrics & verse slides"
                />
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Typography &amp; custom colors</h3>
              <div className="glass space-y-3 rounded-2xl p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="studio-font">Font</label>
                    <ConsoleSelect
                      id="studio-font"
                      value={theme.fontFamily}
                      onChange={(f) => setT({ fontFamily: f })}
                      options={['Geist Variable', 'Inter', 'Montserrat Variable', 'Georgia', 'Segoe UI', 'Arial', 'Verdana'].map((f) => ({
                        value: f,
                        label: f.replace(' Variable', ''),
                        fontFamily: `"${f}", sans-serif`,
                      }))}
                    />
                  </div>
                  <div>
                    <label className="label flex justify-between" htmlFor="studio-size">
                      Size <span className="font-mono text-ink tabular-nums">{theme.fontSize}px</span>
                    </label>
                    <input
                      id="studio-size"
                      type="range"
                      min={24}
                      max={96}
                      value={theme.fontSize}
                      onChange={(e) => setT({ fontSize: Number(e.target.value) })}
                      className="mt-2 w-full"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-subtle/50 px-3 py-2">
                    <span className="text-xs font-medium text-ink">Solid BG</span>
                    <span className="flex items-center gap-2 font-mono text-[11px] text-muted">
                      <span
                        className="relative size-5 overflow-hidden rounded-md border border-line-strong"
                        style={{ background: theme.backgroundType === 'color' ? theme.background : '#111827' }}
                      >
                        <input
                          type="color"
                          value={theme.backgroundType === 'color' ? theme.background : '#111827'}
                          onChange={(e) => setT({ presetId: undefined, backgroundType: 'color', background: e.target.value })}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-subtle/50 px-3 py-2">
                    <span className="text-xs font-medium text-ink">Text color</span>
                    <span className="flex items-center gap-2 font-mono text-[11px] text-muted">
                      <span className="relative size-5 overflow-hidden rounded-md border border-line-strong" style={{ background: theme.textColor }}>
                        <input
                          type="color"
                          value={theme.textColor}
                          onChange={(e) => setT({ textColor: e.target.value })}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Booth workflow &amp; console UI</h3>
              <div className="glass space-y-2 rounded-2xl p-3">
                <div className="grid grid-cols-2 gap-2 px-1">
                  <div>
                    <span className="mb-1 block text-[11px] font-medium text-muted">Console mode</span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
                      {(['dark', 'light'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setUiTheme(m)}
                          className={`rounded-lg py-1 text-xs font-semibold capitalize transition ${
                            uiTheme === m ? 'glass-strong text-ink' : 'text-muted hover:text-ink'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] font-medium text-muted">Default transition</span>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
                      {(['fade', 'cut'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setB({ transition: t })}
                          className={`rounded-lg py-1 text-xs font-semibold capitalize transition ${
                            behavior.transition === t ? 'glass-strong text-ink' : 'text-muted hover:text-ink'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {behavior.transition === 'fade' && (
                  <div className="px-1 pt-1">
                    <span className="mb-1 block text-[11px] font-medium text-muted">Fade speed</span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
                      {(
                        [
                          [250, 'Snappy 250ms'],
                          [400, 'Smooth 400ms'],
                          [700, 'Gentle 700ms'],
                        ] as const
                      ).map(([ms, label]) => (
                        <button
                          key={ms}
                          type="button"
                          onClick={() => setB({ fadeMs: ms })}
                          className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                            behavior.fadeMs === ms ? 'glass-strong text-ink' : 'text-muted hover:text-ink'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <Switch
                  checked={behavior.previewFirst}
                  onChange={(v) => setB({ previewFirst: v })}
                  label="Preview first, then take"
                  hint="Clicking a slide queues Preview; Enter puts it live."
                />
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
