import { api, ArrowIcon, ErrorText, formatDate, Select, useAuth, useChurchPath, useLoad, VerseOfTheDay, type Service, type ServiceDetail } from '@setflow/web';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../components/Layout';
import { cachedLineup } from './ServicePage';

/** Next Sunday as YYYY-MM-DD, the usual date for a new service. */
function nextSunday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return d.toLocaleDateString('en-CA');
}

const STATUS_CHIP = {
  submitted: 'bg-ready-soft text-ready border border-ready/25',
  draft: 'bg-accent-soft text-accent-ink border border-accent/25',
  none: 'bg-warn-soft text-warn border border-warn/25',
};

function statusOf(service: Service) {
  const lineup = service.lineup;
  if (!lineup || lineup.songCount === 0) return { key: 'none' as const, text: 'Needs lineup' };
  const songs = `${lineup.songCount} ${lineup.songCount === 1 ? 'song' : 'songs'}`;
  return lineup.status === 'submitted' ? { key: 'submitted' as const, text: `Ready · ${songs}` } : { key: 'draft' as const, text: `Draft · ${songs}` };
}

function DateTile({ iso }: { iso: string }) {
  const d = new Date(iso);
  return (
    <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
      <span className="font-mono text-[10px] font-bold uppercase">{d.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })}</span>
      <span className="font-mono text-lg leading-none font-bold tabular-nums">{d.getUTCDate()}</span>
    </span>
  );
}

/** The next service set list: immediate, clear, stage-ready. */
function NextUp({ service, isLeader }: { service: Service; isLeader: boolean }) {
  const base = useChurchPath();
  const detail = useLoad(() => api<ServiceDetail>(`${base}/services/${service.id}`), [base, service.id]);
  const songs = new Map(detail.data?.songs.map((s) => [s.id, s]));
  const entries = detail.data?.lineup?.entries ?? [];
  const weekday = new Date(service.date).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' });
  const dateLabel = new Date(service.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const status = statusOf(service);

  return (
    <section aria-labelledby="next-title" className="card overflow-hidden p-0 sm:p-0 lg:col-span-8">
      <div className="border-b border-line bg-subtle/60 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold tracking-[0.12em] text-accent-ink uppercase">Next service</span>
              <span className={`chip ${STATUS_CHIP[status.key]}`}>{status.text}</span>
            </div>
            <h2 id="next-title" className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {service.title} · {weekday}
            </h2>
            <p className="text-sm text-muted">
              {dateLabel}
              {detail.data?.lineup?.leader && ` · Led by ${detail.data.lineup.leader.name}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isLeader && (
              <Link to={`/services/${service.id}/edit`} className="btn-ghost">
                {service.lineup ? 'Edit lineup' : 'Build lineup'}
              </Link>
            )}
            {(service.lineup || !isLeader) && (
              <Link to={`/services/${service.id}`} className="btn group">
                <span>Open chords</span>
                <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {entries.length > 0 ? (
        <ol className="divide-y divide-line">
          {entries.map((entry, i) => {
            const song = songs.get(entry.songId);
            return (
              <li key={i} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-subtle/40 sm:px-6">
                <span className="w-6 shrink-0 font-mono text-sm font-semibold text-faint tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{song?.title ?? 'Removed song'}</span>
                  {song?.artist && <span className="block truncate text-xs text-muted">{song.artist}</span>}
                </span>
                <span className="rounded-lg border border-accent/25 bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-bold text-accent-ink">
                  {entry.key}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="px-6 py-10 text-center">
          {detail.data ? (
            <div className="mx-auto max-w-md space-y-3">
              <span className="chip border border-warn/25 bg-warn-soft text-warn">Action needed</span>
              <p className="text-sm font-semibold text-ink">Nothing built in this Sunday service yet</p>
              <p className="text-xs leading-relaxed text-muted">
                {isLeader
                  ? 'This default Sunday slot is blank. Build the worship lineup with songs and keys so musicians and the projector booth are ready.'
                  : 'This Sunday is scheduled. Your worship leader still needs to add the song lineup here.'}
              </p>
              {isLeader && (
                <div className="pt-1">
                  <Link to={`/services/${service.id}/edit`} className="btn">
                    Build lineup
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <span className="text-sm text-muted">Loading the set list…</span>
          )}
        </div>
      )}
    </section>
  );
}

export function ServicesPage() {
  const base = useChurchPath();
  const { can, user, current } = useAuth();
  const navigate = useNavigate();
  const [showPast, setShowPast] = useState(false);
  const [copyFrom, setCopyFrom] = useState('');
  const list = useLoad(() => api<{ services: Service[] }>(`${base}/services${showPast ? '?past=1' : ''}`), [base, showPast]);
  const [error, setError] = useState<string | null>(null);
  const cached = cachedLineup();
  const isLeader = can('leader');
  const isPastorOnly = can('pastor') && !can('admin') && !isLeader && !can('musician');
  const isOperatorOnly = can('operator') && !can('admin') && !isLeader && !can('musician') && !can('pastor');
  const canCreateService = isLeader || can('pastor');
  const pastorUrl =
    import.meta.env.VITE_PASTOR_URL ||
    (typeof window !== 'undefined' && window.location.port === '5173'
      ? `${window.location.protocol}//${window.location.hostname}:5174`
      : '');

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const { service } = await api<{ service: Service }>(`${base}/services`, {
        body: { date: form.get('date'), title: form.get('title') || undefined, copyLineupFrom: copyFrom || undefined },
      });
      navigate(isLeader ? `/services/${service.id}/edit` : `/services/${service.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const services = list.data?.services ?? [];
  const next = showPast ? undefined : services[0];
  const later = showPast ? services : services.slice(1);
  const withLineups = services.filter((s) => s.lineup);

  const planForm = (
    <form onSubmit={create} className="space-y-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" required defaultValue={nextSunday()} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="title">Service title</label>
          <input id="title" name="title" placeholder="Sunday Service" autoComplete="off" className="field" />
        </div>
      </div>
      {withLineups.length > 0 && (
        <div>
          <label className="label" htmlFor="copy">Start from the lineup of</label>
          <Select
            id="copy"
            value={copyFrom}
            onChange={setCopyFrom}
            options={[
              { value: '', label: 'Nothing, start empty' },
              ...withLineups.map((s) => ({ value: s.id, label: formatDate(s.date), hint: s.title })),
            ]}
          />
        </div>
      )}
      <ErrorText error={error} />
      <button className="btn group w-full sm:w-auto">
        <span>Create and build lineup</span>
        <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </form>
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const quick = [
    { to: next ? `/services/${next.id}` : '/', label: 'This week', desc: 'Open setlist & chords', icon: 'list' as const, show: Boolean(next) },
    { to: '/songs', label: 'Song library', desc: 'Browse chords & hymns', icon: 'search' as const, show: true },
    { to: '/songs/new', label: 'Add a song', desc: 'Paste ChordPro or lyrics', icon: 'plus' as const, show: isLeader },
    { to: '/admin', label: 'Invite team', desc: 'Manage church & roles', icon: 'users' as const, show: can('admin') },
  ].filter((q) => q.show);

  const quickCard = (
    <section aria-labelledby="quick-title" className="card space-y-3 lg:col-span-4">
      <h2 id="quick-title" className="section-label">Quick actions</h2>
      <div className="space-y-2">
        {quick.map((q) => (
          <Link
            key={q.label}
            to={q.to}
            className="group flex items-center gap-3.5 rounded-2xl bg-subtle px-3.5 py-3 transition hover:-translate-y-0.5 hover:bg-accent-soft"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-xs transition group-hover:scale-105">
              <Icon name={q.icon} className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{q.label}</span>
              <span className="block truncate text-xs text-muted">{q.desc}</span>
            </span>
            <ArrowIcon dir="chevron-right" className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
          </Link>
        ))}
        {can('pastor') && pastorUrl && (
          <a
            href={next ? `${pastorUrl}/services/${next.id}` : pastorUrl}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-3.5 rounded-2xl bg-subtle px-3.5 py-3 transition hover:-translate-y-0.5 hover:bg-accent-soft"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-xs transition group-hover:scale-105">
              <Icon name="list" className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">Slide deck editor</span>
              <span className="block truncate text-xs text-muted">Build sermon slides in Pastor Portal</span>
            </span>
            <ArrowIcon dir="chevron-right" className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
          </a>
        )}
      </div>
    </section>
  );

  return (
    <div className="space-y-6 lg:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">
            {greeting}, {user?.name.split(' ')[0]} · {current?.church.name}
          </p>
          <h1 className="page-title mt-1.5">{showPast ? 'Past services' : 'Services'}</h1>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setShowPast(!showPast)}>
          {showPast ? 'Upcoming' : 'Past services'}
        </button>
      </header>

      {/* Hero Daily Memory Verse */}
      {!showPast && <VerseOfTheDay />}

      {/* Role-specific portal notice when an operator or pastor lands on the worship web app */}
      {!showPast && isOperatorOnly && (
        <section className="card flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <span className="chip border border-accent/25 bg-accent-soft text-accent-ink">Projector Operator</span>
            <h2 className="text-lg font-bold tracking-tight text-ink">Run Sunday projection in the Setflow Console app</h2>
            <p className="max-w-xl text-sm text-muted">
              This browser portal shows worship schedules read-only. Open the <strong>Setflow Projector Console</strong> desktop app on the booth laptop (dev command: <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">pnpm --filter @setflow/console dev</code>) and sign in with <span className="font-mono text-xs text-ink">{user?.email}</span>.
            </p>
          </div>
          <Link to="/songs" className="btn-ghost">
            Browse songs
          </Link>
        </section>
      )}

      {!showPast && isPastorOnly && pastorUrl && (
        <section className="card flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <span className="chip border border-accent/25 bg-accent-soft text-accent-ink">Pastor Portal</span>
            <h2 className="text-lg font-bold tracking-tight text-ink">Build your Sunday sermon deck in Pastor Studio</h2>
            <p className="max-w-xl text-sm text-muted">
              Your dedicated PowerPoint-style slide editor, scripture builder, and projector sync status live in the Pastor Portal.
            </p>
          </div>
          <a href={next ? `${pastorUrl}/services/${next.id}` : pastorUrl} className="btn group">
            <span>Open Pastor Portal</span>
            <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
          </a>
        </section>
      )}

      {list.error && (
        <div className="space-y-2">
          <ErrorText error={list.error} />
          {cached && (
            <Link to={`/services/${cached.service.id}`} className="card group flex items-center justify-between font-semibold text-accent-ink transition hover:bg-subtle/40">
              <span>Open the lineup saved on this phone ({formatDate(cached.service.date)})</span>
              <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      )}
      {!list.data && !list.error && <div className="glass h-72 animate-pulse rounded-2xl" aria-label="Loading" />}

      {!showPast && list.data && next && (
        <div className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
          <NextUp service={next} isLeader={isLeader} />
          {quickCard}
        </div>
      )}

      {!showPast && list.data && !next && (
        <div className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
          <section className="card space-y-5 lg:col-span-8">
            <div className="space-y-1.5 border-b border-line pb-4">
              <span className="chip border border-accent/25 bg-accent-soft text-accent-ink">Get started</span>
              <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Plan your next service</h2>
              <p className="text-sm text-muted">
                {canCreateService
                  ? 'Set the Sunday date so worship leaders, pastors, and the projector booth can plan together.'
                  : 'Nothing planned yet. Your worship leader will add the next service here.'}
              </p>
            </div>
            {canCreateService && planForm}
          </section>
          {quickCard}
        </div>
      )}

      {later.length > 0 && (
        <section aria-labelledby="later-title" className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="later-title" className="section-label">{showPast ? 'Earlier services' : 'Coming up'}</h2>
            <span className="font-mono text-xs text-faint tabular-nums">{later.length}</span>
          </div>
          <ul className="divide-y divide-line">
            {later.map((service) => {
              const status = statusOf(service);
              return (
                <li key={service.id}>
                  <Link to={`/services/${service.id}`} className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-3 transition hover:bg-subtle/60">
                    <DateTile iso={service.date} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{service.title}</span>
                      <span className="text-sm text-muted">
                        {new Date(service.date).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}
                      </span>
                    </span>
                    <span className={`chip shrink-0 ${STATUS_CHIP[status.key]}`}>{status.text}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {showPast && list.data && services.length === 0 && (
        <div className="card py-10 text-center text-muted">No past services yet.</div>
      )}

      {canCreateService && !showPast && services.length > 0 && (
        <details className="card group">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-ink">
            Plan another service
            <span aria-hidden="true" className="text-xl text-muted transition group-open:rotate-45">+</span>
          </summary>
          <div className="mt-4 border-t border-line pt-4">{planForm}</div>
        </details>
      )}
    </div>
  );
}
