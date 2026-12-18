import { useEffect, useState, type FormEvent } from 'react';
import avatarConsole from './assets/avatar-console.jpg';
import { bridge, type ConsoleBehaviorSettings, type ServiceBundle, type SlideTheme, type Song, type StoreState } from './bridge';
import { ConsoleSelect } from './ConsoleSelect';
import { ConsoleSettingsModal } from './ConsoleSettings';
import { DailyVerseHero } from './DailyVerseHero';
import { Operator } from './Operator';
import { DEFAULT_BEHAVIOR, DEFAULT_THEME } from './slides';
import { ConsoleThemeToggle } from './theme';

interface ServiceSummary {
  id: string;
  date: string;
  title: string;
  lineup?: { status: string; songCount: number } | null;
  sermon?: { status: string; mode: string; hasContent: boolean } | null;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function applyConsoleChurchTheme(brandColor?: string | null) {
  const hex = brandColor && /^#[0-9a-fA-F]{6}$/.test(brandColor.trim()) ? brandColor.trim() : '#ff7324';
  const clean = hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  document.documentElement.style.setProperty('--church', hex);
  document.documentElement.style.setProperty('--church-ink', lum > 0.42 ? '#14171f' : '#ffffff');
}

export function App() {
  const [store, setStore] = useState<StoreState | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const reload = () =>
    bridge.store.get().then((s) => {
      const m = s.memberships?.find((x) => x.church.id === s.churchId) ?? s.memberships?.[0];
      if (m?.church.logoSquareUrl) localStorage.setItem('shalom.console.logo', m.church.logoSquareUrl);
      if (m?.church.name) localStorage.setItem('shalom.console.churchName', m.church.name);
      setStore(s);
    });
  useEffect(() => void reload(), []);
  useEffect(() => bridge.invite.onOpen(() => void reload()), []);
  useEffect(() => bridge.update.onReady((v) => setStore((s) => (s ? { ...s, updateReady: v } : s))), []);

  useEffect(() => {
    if (!store?.loggedIn) {
      applyConsoleChurchTheme(null);
      return;
    }
    const openBundle = open ? store.services[open] : undefined;
    const activeMembership = store.memberships?.find((m) => m.church.id === store.churchId) ?? store.memberships?.[0];
    applyConsoleChurchTheme(openBundle?.church.brandColor ?? activeMembership?.church.brandColor);
  }, [store, open]);

  if (!store) return <Splash />;
  if (!store.loggedIn || store.pendingInvite) return <Login store={store} onDone={reload} />;

  const theme: SlideTheme = { ...DEFAULT_THEME, ...(store.theme ?? {}) };
  const behavior: ConsoleBehaviorSettings = { ...DEFAULT_BEHAVIOR, ...(store.consoleSettings ?? {}) };

  const updateTheme = (next: SlideTheme) => {
    setStore((prev) => (prev ? { ...prev, theme: next } : prev));
    void bridge.store.patch({ theme: next });
  };

  const updateBehavior = (next: ConsoleBehaviorSettings) => {
    setStore((prev) => (prev ? { ...prev, consoleSettings: next } : prev));
    void bridge.store.patch({ consoleSettings: next });
  };

  const resetTheme = () => updateTheme(DEFAULT_THEME);
  const mediaLibrary = store.mediaLibrary ?? [];

  const importMedia = async () => {
    if (!bridge.media) return;
    const res = await bridge.media.import();
    if (!res.canceled && res.mediaLibrary) {
      setStore((prev) => (prev ? { ...prev, mediaLibrary: res.mediaLibrary } : prev));
      const first = res.added[0];
      if (first) {
        updateTheme({
          ...theme,
          presetId: undefined,
          backgroundType: first.kind,
          background: first.url,
          textColor: '#ffffff',
          textShadow: true,
          overlayOpacity: theme.overlayOpacity ?? 0.35,
        });
      }
    }
  };

  const removeMedia = async (id: string) => {
    if (!bridge.media) return;
    const target = mediaLibrary.find((m) => m.id === id);
    const nextLib = await bridge.media.remove(id);
    setStore((prev) => (prev ? { ...prev, mediaLibrary: nextLib } : prev));
    if (target && theme.background === target.url) {
      updateTheme(DEFAULT_THEME);
    }
  };

  const syncChurchSongs = async (targetChurchId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!targetChurchId) return { ok: false, error: 'Select a church first.' };
    if (bridge.syncSongs) {
      const res = await bridge.syncSongs(targetChurchId);
      if (res.ok) await reload();
      return { ok: res.ok, error: res.error };
    }
    const res = await bridge.api<{ songs: Song[] }>(`/churches/${targetChurchId}/songs?full=1`);
    if (res.ok && res.data) {
      const syncedAt = new Date().toISOString();
      await bridge.store.patch({
        libraries: { ...(store.libraries ?? {}), [targetChurchId]: res.data.songs },
        librariesSyncedAt: { ...(store.librariesSyncedAt ?? {}), [targetChurchId]: syncedAt },
      });
      await reload();
      return { ok: true };
    }
    return { ok: false, error: res.error };
  };

  const bundle = open ? store.services[open] : undefined;
  const logo = bundle ? bundle.church.logoWideUrl || bundle.church.logoSquareUrl : undefined;

  return (
    <>
      {bundle ? (
        <Operator
          key={bundle.service.id}
          store={store}
          bundle={bundle}
          theme={theme}
          behavior={behavior}
          onChangeTheme={updateTheme}
          onChangeBehavior={updateBehavior}
          onOpenStudio={() => setSettingsOpen(true)}
          onBack={() => setOpen(null)}
          onResync={async () => {
            await bridge.sync(bundle.church.id, bundle.service.id);
            await reload();
          }}
          onSyncSongs={() => syncChurchSongs(bundle.church.id)}
        />
      ) : (
        <ServicePicker
          store={store}
          onOpen={setOpen}
          onOpenSettings={() => setSettingsOpen(true)}
          onChange={reload}
          onSyncSongs={syncChurchSongs}
        />
      )}

      <ConsoleSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        behavior={behavior}
        mediaLibrary={mediaLibrary}
        onChangeTheme={updateTheme}
        onChangeBehavior={updateBehavior}
        onImportMedia={importMedia}
        onRemoveMedia={removeMedia}
        onResetTheme={resetTheme}
        logo={logo}
      />
    </>
  );
}

function ShalomMark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="86 98 354 298" fill="currentColor" className={className} aria-hidden="true">
      <path d="M216 270C176 226 136 178 104 136c40 20 80 54 118 100Z" opacity="0.72" />
      <path d="M384 194c-14-6-22-20-42-26-32-10-60 12-80 50-24-50-70-94-124-110 18 50 42 106 68 152-38 32-80 64-114 90 34 8 76-4 110-24-16 24-36 46-60 62 74 2 154-48 186-122 12-28 20-50 38-58 8-4 16-8 18-14Z" />
      <path d="M386 178c8-26 32-38 48-34-6 22-28 36-48 34Z" opacity="0.82" />
    </svg>
  );
}

function Splash() {
  const logo = localStorage.getItem('shalom.console.logo');
  const cachedName = localStorage.getItem('shalom.console.churchName');
  const name = cachedName ?? 'Shalom Console';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <div className="relative flex size-16 items-center justify-center">
        <span aria-hidden="true" className="absolute inset-0 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
        {logo ? (
          <img src={logo} alt="" className="size-12 rounded-full object-cover shadow-xs" />
        ) : cachedName ? (
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-sm font-bold text-white shadow-xs">
            {cachedName.trim().charAt(0).toUpperCase()}
          </span>
        ) : (
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-white shadow-xs">
            <ShalomMark className="size-8" />
          </span>
        )}
      </div>
      <span className="font-mono text-xs font-medium text-muted">Loading {name}…</span>
    </div>
  );
}

function ConsoleHeroAvatar() {
  return (
    <div className="relative -mr-3 flex h-[162px] w-[142px] shrink-0 items-end justify-center self-end overflow-hidden sm:h-[190px] sm:w-[172px] lg:-mx-8 lg:mr-0 lg:mt-2 lg:h-[290px] lg:w-auto lg:self-stretch">
      <img
        src={avatarConsole}
        alt=""
        className="h-[195px] w-[195px] max-w-none object-cover object-bottom select-none sm:h-[225px] sm:w-[225px] lg:h-[340px] lg:w-[340px]"
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 24%, black 100%), linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 24%, black 100%), linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        }}
      />
    </div>
  );
}

function Login({ store, onDone }: { store: StoreState; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showServer, setShowServer] = useState(false);
  // Opened from an operator invite link: offer to create an account (or sign in) and join that church.
  const inviteCode = store.pendingInvite;
  const [invite, setInvite] = useState<{ church: { name: string; logoSquareUrl?: string | null }; usable: boolean } | null>(null);
  const [haveAccount, setHaveAccount] = useState(false);
  useEffect(() => {
    if (!inviteCode) return;
    bridge.api<{ church: { name: string; logoSquareUrl?: string | null }; usable: boolean }>(`/invites/${inviteCode}`).then((res) => {
      if (res.ok) setInvite(res.data!);
      else setError(res.error ?? 'This invite link is not valid.');
    });
  }, [inviteCode]);
  const joining = Boolean(inviteCode) && !haveAccount;
  const [typingCode, setTypingCode] = useState(false);
  const cachedLogo = invite ? (invite.church.logoSquareUrl ?? null) && `${store.apiUrl.replace(/\/$/, '')}${invite.church.logoSquareUrl}` : localStorage.getItem('shalom.console.logo');
  const cachedChurch = invite?.church.name ?? localStorage.getItem('shalom.console.churchName');

  const run = async (action: () => Promise<{ ok: boolean; status?: number; error?: string }>) => {
    setBusy(true);
    setError(null);
    const res = await action();
    setBusy(false);
    if (res.ok) onDone();
    else setError(res.error ?? 'Something went wrong');
  };
  const notNow = () => bridge.invite.dismiss().then(onDone);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (joining) {
      return run(() =>
        bridge.register({ name: String(form.get('name')), email: String(form.get('email')), password: String(form.get('password')) }),
      );
    }
    setBusy(true);
    setError(null);
    const res = await bridge.login({
      apiUrl: String(form.get('apiUrl')),
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    setBusy(false);
    if (res.ok) onDone();
    else {
      setError(res.error ?? 'Could not log in');
      if (res.status === 0) setShowServer(true);
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-y-auto p-3 sm:p-6 lg:p-10">
      <div className="glass-strong relative grid w-full max-w-[58rem] overflow-hidden rounded-[28px] p-2.5 sm:rounded-[32px] sm:p-4 lg:grid-cols-[1.02fr_1fr]">
        <div className="absolute top-6 right-6 z-20 hidden lg:block">
          <ConsoleThemeToggle />
        </div>

        {/* Left (Desktop) / Top (Mobile): Warm Gradient Hero Panel */}
        <div className="hero-orange relative flex flex-row items-center justify-between gap-2 overflow-hidden rounded-[22px] px-4 pt-4 pb-0 sm:rounded-[24px] sm:px-7 sm:pt-7 lg:flex-col lg:items-stretch lg:justify-between lg:px-8 lg:pt-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-white/15 blur-2xl"
          />
          <div className="relative min-w-0 flex-1 space-y-2 pb-4 sm:space-y-3 sm:pb-6 lg:flex-none lg:pb-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/16 px-2.5 py-1 text-xs font-semibold tracking-tight text-white ring-1 ring-white/20">
              <ShalomMark className="size-4.5" />
              <span>Shalom</span>
            </div>
            <h2 className="text-[1.18rem] leading-[1.16] font-bold tracking-[-0.03em] text-white sm:text-2xl lg:text-[2rem] xl:text-[2.15rem]">
              Simplify projection
              <br />
              with{' '}
              <span className="relative inline-block">
                our console.
                <svg viewBox="0 0 210 14" fill="none" className="absolute -bottom-1.5 left-0 w-full lg:-bottom-2" aria-hidden="true">
                  <path
                    d="M3 10.5C60 3 145 2.5 207 9.5"
                    stroke="white"
                    strokeOpacity="0.92"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h2>
            <p className="hidden max-w-xs text-sm leading-relaxed text-white/90 sm:block">
              Sync Sunday lineups, song libraries, and bilingual Bible slides once — run smoothly offline in the booth.
            </p>
            <p className="max-w-[11.5rem] text-xs leading-snug text-white/90 sm:hidden">Offline-ready projection booth</p>
          </div>

          <ConsoleHeroAvatar />
        </div>

        {/* Right (Desktop) / Bottom (Mobile): Clean Centered Login Column */}
        <div className="relative flex flex-col justify-center px-4 pt-6 pb-6 sm:px-10 sm:py-10 lg:py-12">
          <div className="absolute top-4 right-3 z-20 lg:hidden">
            <ConsoleThemeToggle />
          </div>
          <div className="mx-auto w-full max-w-[21.5rem] space-y-5 sm:space-y-6">
            <div className="space-y-4 text-center">
              <div className="inline-flex items-center justify-center gap-2.5">
                {cachedLogo ? (
                  <img src={cachedLogo} alt="" className="size-10 rounded-full border border-line object-cover shadow-xs" />
                ) : (
                  <span
                    className="flex size-10 items-center justify-center rounded-full bg-accent text-white shadow-[0_6px_18px_-4px_rgb(255_112_28/0.45)]"
                    aria-hidden="true"
                  >
                    <ShalomMark className="size-7" />
                  </span>
                )}
                <div className="text-left">
                  <span className="block text-lg leading-tight font-bold tracking-tight text-ink">{cachedChurch || 'Shalom'}</span>
                  <span className="block font-mono text-[10px] font-medium tracking-wider text-faint uppercase">
                    Projector Console
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <h1 className="text-[1.7rem] leading-tight font-bold tracking-[-0.025em] text-ink">
                  {inviteCode ? `Join ${invite?.church.name ?? 'your church'}` : 'Welcome Back'}
                </h1>
                <p className="text-xs text-muted sm:text-[13px]">
                  {joining ? 'Create your projector operator account' : inviteCode ? 'Log in to join as projector operator' : 'Please login to your projector console'}
                </p>
              </div>
            </div>

            {inviteCode && store.loggedIn && (
              <button type="button" className="btn-primary h-11 w-full rounded-xl text-sm font-semibold" disabled={busy || !invite?.usable} onClick={() => run(() => bridge.invite.accept())}>
                Join as {store.user?.name}
              </button>
            )}
            {inviteCode && invite && !invite.usable && (
              <p role="alert" className="rounded-xl border border-live/25 bg-live-soft px-3 py-2 text-xs font-medium text-live">
                This invite link has expired or is no longer valid. Ask your admin for a new one.
              </p>
            )}

            <form onSubmit={submit} className="space-y-3.5">
              {joining && (
                <div>
                  <label className="sr-only" htmlFor="name">
                    Your name
                  </label>
                  <input id="name" name="name" autoComplete="name" placeholder="Your name" required className="field min-h-11 px-4" />
                </div>
              )}
              <div>
                <label className="sr-only" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  placeholder="Email address"
                  spellCheck={false}
                  required
                  className="field min-h-11 px-4"
                />
              </div>

              <div className="relative">
                <label className="sr-only" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete={joining ? 'new-password' : 'current-password'}
                  minLength={joining ? 8 : undefined}
                  placeholder={joining ? 'Create password (8+ chars)' : 'Password'}
                  required
                  className="field min-h-11 px-4 pr-11"
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-faint transition hover:text-ink"
                >
                  {showPass ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden="true">
                      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden="true">
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" y1="2" x2="22" y2="22" />
                    </svg>
                  )}
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowServer((v) => !v)}
                  className="text-[11px] font-medium text-faint transition hover:text-accent-ink"
                >
                  {showServer ? 'Hide server settings' : 'Server settings'}
                </button>
              </div>

              <div className={showServer ? 'block space-y-1.5' : 'hidden'}>
                <label className="label" htmlFor="apiUrl">
                  Server URL
                </label>
                <input id="apiUrl" name="apiUrl" type="url" defaultValue={store.apiUrl} required className="field font-mono text-xs" />
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-live/25 bg-live-soft px-3 py-2 text-xs font-medium text-live">
                  {error}
                </p>
              )}

              <button className="btn-primary h-11 w-full rounded-xl text-sm font-semibold" disabled={busy}>
                {busy ? 'Please wait…' : joining ? 'Create account and join' : 'Login'}
              </button>
            </form>

            {!inviteCode &&
              (typingCode ? (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void bridge.invite.set(String(new FormData(e.currentTarget).get('code'))).then(onDone);
                  }}
                >
                  <label className="sr-only" htmlFor="invite-code">
                    Invite code
                  </label>
                  <input id="invite-code" name="code" placeholder="Invite code" required autoFocus spellCheck={false} className="field min-h-10 flex-1 px-3 font-mono text-sm" />
                  <button className="btn h-10 px-4 text-xs">Continue</button>
                </form>
              ) : (
                <button type="button" onClick={() => setTypingCode(true)} className="block w-full text-center text-xs font-semibold text-accent-ink hover:underline">
                  New operator? Enter your invite code
                </button>
              ))}

            {inviteCode && (
              <div className="flex justify-between text-xs">
                <button type="button" onClick={() => setHaveAccount((v) => !v)} className="font-semibold text-accent-ink hover:underline">
                  {haveAccount ? 'I need a new account' : 'I already have an account'}
                </button>
                <button type="button" onClick={notNow} className="text-faint hover:text-ink">
                  Not now
                </button>
              </div>
            )}

            <p className="text-center text-xs text-faint">
              Offline-ready booth app · connects once to sync · v{store.version}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ServicePicker({
  store,
  onOpen,
  onOpenSettings,
  onChange,
  onSyncSongs,
}: {
  store: StoreState;
  onOpen: (id: string) => void;
  onOpenSettings: () => void;
  onChange: () => Promise<void>;
  onSyncSongs: (churchId: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const memberships = store.memberships ?? [];
  const churchId = store.churchId ?? memberships[0]?.church.id ?? '';
  const [online, setOnline] = useState<ServiceSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [syncingSongs, setSyncingSongs] = useState(false);

  useEffect(() => {
    if (!churchId) return;
    bridge.api<{ services: ServiceSummary[] }>(`/churches/${churchId}/services`).then((res) => {
      setOnline(res.ok ? res.data!.services : []);
      setError(res.ok ? null : (res.error ?? null));
    });
    void onSyncSongs(churchId);
  }, [churchId]);

  const syncLibrary = async () => {
    if (!churchId) return;
    setSyncingSongs(true);
    const res = await onSyncSongs(churchId);
    setSyncingSongs(false);
    if (!res.ok) setError(res.error ?? 'Could not sync songs.');
  };

  const libraryCount = store.libraries?.[churchId]?.length ?? 0;

  const sync = async (serviceId: string) => {
    setSyncing(serviceId);
    const res = await bridge.sync(churchId, serviceId);
    setSyncing(null);
    if (!res.ok) return setError(res.error ?? 'Sync failed');
    await onChange();
    onOpen(serviceId);
  };

  const synced: ServiceBundle[] = Object.values(store.services)
    .filter((b) => b.church.id === churchId)
    .sort((a, b) => a.service.date.localeCompare(b.service.date));

  const upcomingUnsynced = online?.filter((s) => !store.services[s.id]) ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-10 px-4 pt-3 sm:px-6">
        <header className="glass-strong flex items-center gap-3 rounded-[24px] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent text-white shadow-xs" aria-hidden="true">
              <ShalomMark className="size-5.5" />
            </span>
            <span className="text-sm font-bold tracking-tight text-ink">Shalom</span>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-accent-ink uppercase">
              Projector Console
            </span>
          </div>

        {memberships.length > 1 && (
          <ConsoleSelect
            ariaLabel="Church"
            className="ml-2 w-48"
            buttonClassName="py-1 text-xs font-medium"
            value={churchId}
            onChange={(val) => bridge.store.patch({ churchId: val }).then(onChange)}
            options={memberships.map((m) => ({ value: m.church.id, label: m.church.name }))}
          />
        )}

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs font-medium text-muted sm:inline">{store.user?.name}</span>
          <span className="font-mono text-[11px] text-faint" title="Console version">v{store.version}</span>
          {store.updateReady && (
            <button type="button" onClick={() => bridge.update.install()} className="btn h-8 px-3 text-xs" title="Installs now. It also installs on its own when you close the console.">
              Update ready (v{store.updateReady}) · Restart
            </button>
          )}
          <button type="button" onClick={onOpenSettings} className="btn h-8 px-3 text-xs">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.78 1 1.41 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            Console Settings
          </button>
          <ConsoleThemeToggle />
          <button className="btn h-8 px-3 text-xs" onClick={() => bridge.logout().then(onChange)}>
            Log out
          </button>
        </div>
        </header>
      </div>

      <main className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,0.7fr)] lg:content-stretch lg:overflow-hidden">
        <div className="min-h-0 space-y-6 lg:overflow-y-auto lg:pr-1">
          {store.seenVersion !== store.version && store.releaseNotes.length > 0 && (
            <section role="status" className="rounded-2xl border border-accent/25 bg-accent-soft px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Updated to v{store.version}. What's new:</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
                    {store.releaseNotes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </div>
                <button type="button" onClick={() => bridge.store.patch({ seenVersion: store.version }).then(onChange)} className="btn h-8 shrink-0 px-3 text-xs">
                  Got it
                </button>
              </div>
            </section>
          )}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">Service launcher</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Select a service</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="glass-strong rounded-full px-3 py-1 font-mono text-[11px] text-muted">
                {synced.length} synced locally
              </span>
              <span className="glass-strong rounded-full px-3 py-1 font-mono text-[11px] text-muted">
                {libraryCount} {libraryCount === 1 ? 'song' : 'songs'} cached
              </span>
              <button type="button" className="btn h-7 px-2.5 text-[11px]" disabled={syncingSongs || !churchId} onClick={syncLibrary}>
                {syncingSongs ? 'Syncing songs…' : 'Sync songs'}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-medium text-warn">
              {error}
            </p>
          )}

          <section className="space-y-3">
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              On this laptop · works offline
            </h2>

            {synced.length === 0 ? (
              <div className="glass-strong rounded-[24px] border-dashed px-5 py-8 text-center">
                <p className="text-sm font-medium text-muted">No services synced yet.</p>
                <p className="mt-1 text-xs text-faint">Sync an upcoming service below before Sunday so everything runs offline.</p>
              </div>
            ) : (
              <div className="glass-strong divide-y divide-line overflow-hidden rounded-[24px]">
                {synced.map((b) => {
                  const d = new Date(b.service.date);
                  const month = d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
                  const day = d.getUTCDate();
                  return (
                    <div key={b.service.id} className="flex items-center gap-4 px-5 py-4 transition hover:bg-subtle/60">
                      <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-accent-soft font-mono text-accent-ink">
                        <span className="text-[9px] font-bold tracking-wider uppercase">{month}</span>
                        <span className="text-base leading-none font-bold tabular-nums">{day}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-ink">{b.service.title}</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-ready-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-ready">
                            <span className="size-1.5 rounded-full bg-ready" />
                            Offline ready
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatDate(b.service.date)} · Synced {new Date(b.syncedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button className="btn" disabled={syncing !== null} onClick={() => sync(b.service.id)}>
                          {syncing === b.service.id ? 'Syncing…' : 'Sync again'}
                        </button>
                        <button className="btn-primary px-4" onClick={() => onOpen(b.service.id)}>
                          Run
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              Upcoming on server
            </h2>
            {online === null ? (
              <div className="glass-strong h-16 animate-pulse rounded-[24px]" />
            ) : upcomingUnsynced.length === 0 ? (
              <p className="glass-strong rounded-[24px] px-5 py-4 text-sm text-muted">
                All upcoming services are already synced to this laptop.
              </p>
            ) : (
              <div className="glass-strong divide-y divide-line overflow-hidden rounded-[24px]">
                {upcomingUnsynced.map((s) => {
                  const d = new Date(s.date);
                  const month = d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
                  const day = d.getUTCDate();
                  const missingParts: string[] = [];
                  if (!s.lineup || s.lineup.songCount === 0) missingParts.push('worship lineup');
                  if (!s.sermon?.hasContent) missingParts.push('sermon slides');
                  return (
                    <div key={s.id} className="flex items-center gap-4 px-5 py-4 transition hover:bg-subtle/60">
                      <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-accent-soft font-mono text-accent-ink">
                        <span className="text-[9px] font-bold tracking-wider uppercase">{month}</span>
                        <span className="text-base leading-none font-bold tabular-nums">{day}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-ink">{s.title}</span>
                          {missingParts.length > 0 && (
                            <span className="inline-flex items-center rounded-full border border-warn/25 bg-warn-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-warn">
                              Needs {missingParts.join(' & ')}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatDate(s.date)} ·{' '}
                          {s.lineup && s.lineup.songCount > 0 ? `${s.lineup.status} lineup (${s.lineup.songCount} songs)` : 'Blank Sunday slot'}
                          {s.sermon?.hasContent ? ` · Sermon ${s.sermon.status}` : ''}
                        </p>
                      </div>
                      <button className="btn-primary px-4" disabled={syncing !== null} onClick={() => sync(s.id)}>
                        {syncing === s.id ? 'Syncing…' : 'Sync'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="order-first min-h-0 lg:order-none">
          <DailyVerseHero fill />
        </aside>
      </main>
    </div>
  );
}
