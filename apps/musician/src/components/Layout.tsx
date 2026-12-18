import { ROLE_LABELS } from '@shalom/shared';
import { ChurchBadge, Select, selectChurch, ThemeToggle, useAuth, WhatsNew } from '@shalom/web';
import type { ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';

/** Small stroke icons (24×24 viewBox), drawn in the current text colour. */
const ICONS: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9v11h13V9M10 20v-5.5h4V20" />
    </>
  ),
  chat: <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" />
    </>
  ),
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
      <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5.5l11-2v12.5" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  church: (
    <>
      <path d="M12 2v4M10 4h4M5 21V11l7-5 7 5v10" />
      <path d="M10 21v-4a2 2 0 0 1 4 0v4M3 21h18" />
    </>
  ),
};

export function Icon({ name, className = 'size-6' }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function Layout() {
  const { current, memberships, can, signOut, user } = useAuth();
  const tabs = [
    { to: '/', label: 'Home', icon: 'home' as const, end: true },
    { to: '/services', label: 'Services', icon: 'calendar' as const, end: false },
    { to: '/songs', label: 'Songs', icon: 'music' as const, end: false },
    { to: '/team', label: 'Team', icon: 'chat' as const, end: false },
    ...(can('admin') ? [{ to: '/admin', label: 'Church', icon: 'church' as const, end: false }] : []),
  ];
  const churchName = current?.church.name ?? 'Shalom';
  // Every role this person holds here, so someone with several sees all of them.
  const portalLabel = current?.roles.map((r) => ROLE_LABELS[r]).join(' · ') || 'Church team';
  const churchPicker =
    memberships.length > 1 ? (
      <Select
        ariaLabel="Church"
        value={current?.church.id ?? ''}
        onChange={selectChurch}
        options={memberships.map((m) => ({ value: m.church.id, label: m.church.name }))}
        buttonClassName="min-h-8 border-0 bg-transparent px-1 py-0.5 text-sm font-semibold shadow-none backdrop-blur-none"
      />
    ) : (
      <p className="truncate leading-tight font-semibold text-ink">{churchName}</p>
    );
  const initials = (user?.name ?? '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Desktop: a full-height panel along the edge, like the console's side panel */}
      <aside className="deck sticky top-0 hidden h-dvh border-y-0 border-l-0 lg:flex">
        <div className="flex w-full flex-col px-3 py-4">
          <div className="flex items-center gap-3 rounded-2xl px-2 py-1">
            <ChurchBadge name={churchName} logo={current?.church.logoSquareUrl} className="size-10 rounded-full" />
            <div className="min-w-0 flex-1">
              {churchPicker}
              <p className="truncate text-xs text-muted" title={portalLabel}>{portalLabel}</p>
            </div>
          </div>

          <nav aria-label="Main" className="mt-6 space-y-1.5">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg border px-2.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'key border-ink text-ink'
                      : 'border-transparent text-muted hover:bg-key hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex size-7 items-center justify-center rounded-md transition ${
                        isActive ? 'bg-ink text-deck' : 'text-muted'
                      }`}
                    >
                      <Icon name={tab.icon} className="size-4" />
                    </span>
                    {tab.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto space-y-3 border-t border-line pt-4">
            <ThemeToggle segmented />
            <div className="key flex items-center gap-3 rounded-lg px-3 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white shadow-xs">
                {initials}
              </span>
              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{user?.name}</p>
              <button
                type="button"
                onClick={signOut}
                title="Log out"
                aria-label="Log out"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-canvas hover:text-accent-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="relative flex min-h-dvh flex-col">
        {/* Phone: frosted header */}
        <header className="deck sticky top-0 z-20 border-x-0 border-t-0 lg:hidden">
          <div className="flex items-center gap-3 px-4 py-2.5">
            <ChurchBadge name={churchName} logo={current?.church.logoSquareUrl} />
            <div className="min-w-0 flex-1">{churchPicker}</div>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={signOut}
              title="Log out"
              aria-label="Log out"
              className="flex size-9 items-center justify-center rounded-full bg-subtle text-xs font-bold text-ink"
            >
              {initials}
            </button>
          </div>
        </header>

        <main className="relative w-full max-w-[92rem] flex-1 px-3 pt-4 pb-24 sm:px-5 lg:px-6 lg:pt-6 lg:pb-10">
          <WhatsNew />
          <Outlet />
          <p className="mt-12 text-center font-mono text-[11px] text-faint">Shalom {import.meta.env.VITE_APP_VERSION}</p>
        </main>
      </div>

      {/* Phone: a bar along the bottom, like the console's status bar */}
      <nav aria-label="Main" className="deck fixed inset-x-0 bottom-0 z-20 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto flex max-w-3xl px-2">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => `group flex flex-1 flex-col items-center gap-0.5 border-t-2 py-1.5 text-[11px] font-semibold ${isActive ? 'border-ink text-ink' : 'border-transparent text-muted'}`}
            >
              {({ isActive }) => (
                <>
                  <span className={`flex h-7 w-12 items-center justify-center rounded-md transition ${isActive ? 'bg-key' : ''}`}>
                    <Icon name={tab.icon} className="size-[22px]" />
                  </span>
                  {tab.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
