import { api, ArrowIcon, ChurchBadge, ChurchSpinner, ErrorText, formatDate, JoinPage, LoginPage, RegisterPage, SermonEditor, ThemeToggle, useAuth, useChurchPath, useLoad, VerseOfTheDay, WhatsNew, type Service } from '@shalom/web';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router';

export function App() {
  const { user, current, loading, can, signOut } = useAuth();
  if (loading) return <ChurchSpinner />;
  if (!user || !current) {
    return (
      <Routes>
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }
  return (
    <div className="relative min-h-dvh">
      <div className="sticky top-0 z-20 bg-gradient-to-b from-canvas via-canvas/90 to-transparent px-3 pt-3 pb-2 sm:px-6">
        <header className="glass-strong mx-auto flex max-w-6xl items-center gap-3 rounded-[24px] px-4 py-2.5 sm:px-5">
          <ChurchBadge name={current.church.name} logo={current.church.logoSquareUrl} className="size-10 rounded-full" />
          <Link to="/" className="min-w-0 flex-1">
            <p className="truncate leading-tight font-semibold text-ink">{current.church.name}</p>
            <p className="font-mono text-[10px] tracking-wider text-muted uppercase">Pastor portal</p>
          </Link>
          <ThemeToggle compact className="sm:hidden" />
          <ThemeToggle segmented className="hidden w-36 sm:grid" />
          <button type="button" className="btn-ghost h-9 px-3.5 text-xs" onClick={signOut}>
            Log out
          </button>
        </header>
      </div>
      <main className="relative mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <WhatsNew />
        {!can('pastor') ? (
          <div className="card space-y-3 text-muted">
            <p className="font-semibold text-ink">This portal is for pastors.</p>
            <p className="text-sm">Ask your church admin to grant you the Pastor role, or open the Worship &amp; Musicians app instead.</p>
            {typeof window !== 'undefined' && (
              <a
                href={
                  import.meta.env.VITE_MUSICIAN_URL ||
                  `${window.location.protocol}//${window.location.hostname}:5173`
                }
                className="btn inline-flex"
              >
                Open Worship App
              </a>
            )}
          </div>
        ) : (
          <Routes>
            <Route index element={<ServiceList />} />
            <Route path="services/:serviceId" element={<SermonEditor />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
        <p className="mt-12 text-center font-mono text-[11px] text-faint">Shalom {import.meta.env.VITE_APP_VERSION}</p>
      </main>
    </div>
  );
}

function nextSunday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return d.toLocaleDateString('en-CA');
}

function ServiceList() {
  const base = useChurchPath();
  const { user, current } = useAuth();
  const navigate = useNavigate();
  const list = useLoad(() => api<{ services: Service[] }>(`${base}/services`), [base]);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [next, ...later] = list.data?.services ?? [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const createService = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setCreating(true);
    setPlanError(null);
    try {
      const { service } = await api<{ service: Service }>(`${base}/services`, {
        body: { date: form.get('date'), title: form.get('title') || undefined },
      });
      navigate(`/services/${service.id}`);
    } catch (err) {
      setPlanError((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">
            {greeting}, {user?.name.split(' ')[0]} · {current?.church.name}
          </p>
          <h1 className="page-title mt-1.5">Sermon studio</h1>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setPlanning((v) => !v)}>
          {planning ? 'Cancel' : '+ Plan Sunday service'}
        </button>
      </header>

      {planning && (
        <form onSubmit={createService} className="card space-y-4">
          <div>
            <p className="section-label">Create a service</p>
            <p className="mt-1 text-sm text-muted">Start a Sunday service date so you can prepare your slide deck immediately.</p>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="service-date">Date</label>
              <input id="service-date" name="date" type="date" required defaultValue={nextSunday()} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="service-title">Service title</label>
              <input id="service-title" name="title" placeholder="Sunday Service" autoComplete="off" className="field" />
            </div>
          </div>
          <ErrorText error={planError} />
          <button className="btn" disabled={creating}>
            {creating ? 'Creating…' : 'Create & open slide editor'}
          </button>
        </form>
      )}

      {/* Hero Daily Memory Verse */}
      <VerseOfTheDay />

      <ErrorText error={list.error} />
      {!list.data && !list.error && <div className="glass h-48 animate-pulse rounded-2xl" aria-label="Loading" />}

      {list.data && (
        <div className="space-y-5">
          {next ? (
            <section className="card overflow-hidden p-0 sm:p-0">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line bg-subtle/60 px-5 py-5 sm:px-6">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip border border-accent/25 bg-accent-soft text-accent-ink">Next service</span>
                    {!next.sermon?.hasContent ? (
                      <span className="chip border border-warn/25 bg-warn-soft text-warn">Needs sermon deck</span>
                    ) : next.sermon.status === 'submitted' ? (
                      <span className="chip border border-ready/25 bg-ready-soft text-ready">Ready · Synced</span>
                    ) : (
                      <span className="chip border border-accent/25 bg-accent-soft text-accent-ink">Draft saved</span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                    {new Date(next.date).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })} · {next.title}
                  </h2>
                  <p className="text-sm text-muted">
                    {new Date(next.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                    {' · '}
                    Speaker: {user?.name}
                  </p>
                </div>
                <Link to={`/services/${next.id}`} className="btn group">
                  <span>{next.sermon?.hasContent ? 'Open slide editor' : 'Build slide deck'}</span>
                  <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <div className="px-5 py-4 text-sm sm:px-6">
                {!next.sermon?.hasContent ? (
                  <p className="font-medium text-warn">
                    This default Sunday service is still blank — open the slide deck editor to add your sermon title, scripture, and points before Sunday.
                  </p>
                ) : (
                  <p className="text-muted">
                    {next.sermon.status === 'submitted'
                      ? 'Your sermon slides are ready and synced automatically with the Projector Console.'
                      : 'Draft saved — submit in the editor when ready to sync with the Projector Console.'}
                  </p>
                )}
              </div>
            </section>
          ) : (
            <div className="card space-y-3 py-10 text-center text-muted">
              <p>No services planned yet. Create a Sunday service above to start your slide deck.</p>
              <button type="button" className="btn" onClick={() => setPlanning(true)}>
                + Plan Sunday service
              </button>
            </div>
          )}

          {later.length > 0 && (
            <section className="card">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-label">Coming up · Sundays</h2>
                <span className="font-mono text-xs text-faint tabular-nums">{later.length}</span>
              </div>
              <ul className="divide-y divide-line">
                {later.map((s) => {
                  const hasDeck = Boolean(s.sermon?.hasContent);
                  return (
                    <li key={s.id}>
                      <Link to={`/services/${s.id}`} className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-3 transition hover:bg-subtle/60">
                        <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
                          <span className="font-mono text-[10px] font-bold uppercase">{new Date(s.date).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })}</span>
                          <span className="font-mono text-lg leading-none font-bold tabular-nums">{new Date(s.date).getUTCDate()}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{s.title}</span>
                          <span className="text-sm text-muted">
                            {formatDate(s.date)}
                            {!hasDeck && ' · Needs sermon deck'}
                          </span>
                        </span>
                        <span
                          className={`chip shrink-0 ${
                            !hasDeck
                              ? 'border border-warn/25 bg-warn-soft text-warn'
                              : s.sermon?.status === 'submitted'
                                ? 'border border-ready/25 bg-ready-soft text-ready'
                                : 'border border-line bg-subtle text-muted'
                          }`}
                        >
                          {!hasDeck ? 'Needs sermon' : s.sermon?.status === 'submitted' ? 'Ready' : 'Draft'}
                        </span>
                        <ArrowIcon dir="chevron-right" className="size-4 text-faint" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
