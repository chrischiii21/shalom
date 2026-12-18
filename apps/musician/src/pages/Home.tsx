import type { Role } from '@shalom/shared';
import {
  api,
  ArrowIcon,
  ErrorText,
  useAuth,
  useChurchPath,
  useLiveLoad,
  useLoad,
  type Post,
  type Service,
  type ServiceDetail,
} from '@shalom/web';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Composer, Initials, timeAgo } from '../components/Feed';

/** Short role names for the to-do tags. */
const ROLE_TAG: Record<Role, string> = {
  admin: 'Admin',
  leader: 'Worship leader',
  musician: 'Musician',
  pastor: 'Pastor',
  operator: 'Operator',
};

interface Todo {
  role: Role;
  text: string;
  to?: string;
}

const DAY = 86_400_000;
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

function daysUntil(iso: string): string {
  const today = new Date();
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((new Date(iso).getTime() - start) / DAY);
  return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/**
 * Everyone's to-dos for the coming two weeks, from the roles they actually hold.
 * Admins pass every permission check, but they only get admin to-dos here unless they hold the other roles too.
 */
function todosFor(roles: readonly Role[], services: Service[], openInvites: number): Todo[] {
  const has = (role: Role) => roles.includes(role);
  const horizon = Date.now() + 14 * DAY;
  const soon = services.filter((s, i) => i === 0 || new Date(s.date).getTime() <= horizon);
  const next = services[0];
  const todos: Todo[] = [];

  for (const s of soon) {
    if (has('leader')) {
      if (!s.lineup || s.lineup.songCount === 0) todos.push({ role: 'leader', text: `Build the lineup for ${dayLabel(s.date)}`, to: `/services/${s.id}/edit` });
      else if (s.lineup.status !== 'submitted') todos.push({ role: 'leader', text: `Submit the lineup for ${dayLabel(s.date)}`, to: `/services/${s.id}/edit` });
    }
    if (has('pastor')) {
      if (!s.sermon?.hasContent) todos.push({ role: 'pastor', text: `Add the sermon for ${dayLabel(s.date)}`, to: `/services/${s.id}/sermon` });
      else if (s.sermon.status !== 'submitted') todos.push({ role: 'pastor', text: `Submit the sermon for ${dayLabel(s.date)}`, to: `/services/${s.id}/sermon` });
    }
  }
  if (next && has('musician') && next.lineup?.status === 'submitted' && next.lineup.songCount > 0) {
    const n = next.lineup.songCount;
    todos.push({ role: 'musician', text: `Practise ${n} ${n === 1 ? 'song' : 'songs'} for ${dayLabel(next.date)}`, to: `/services/${next.id}` });
  }
  if (next && has('operator') && !next.syncedAt) {
    todos.push({ role: 'operator', text: `Sync ${dayLabel(next.date)} on the projector console` });
  }
  if (has('admin') && openInvites > 0) {
    todos.push({ role: 'admin', text: `${openInvites} ${openInvites === 1 ? 'invite hasn’t' : 'invites haven’t'} been used yet`, to: '/admin' });
  }
  return todos;
}

/** A flat panel with a small heading row, like the console's panels. */
function Card({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`deck flex flex-col rounded-lg ${className}`} aria-label={title}>
      <header className="flex min-h-10 items-center justify-between gap-3 border-b border-deck-line px-4 py-2">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {action}
      </header>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </section>
  );
}

function Check({ done }: { done: boolean }) {
  return done ? (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ready text-white">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="size-3" aria-hidden="true">
        <path d="m5 12 5 5 9-10" />
      </svg>
    </span>
  ) : (
    <span className="size-5 shrink-0 rounded-full border-2 border-line-strong" />
  );
}

/** The three hand-offs that make a Sunday ready, the same for everyone so the whole team sees where things stand. */
function Readiness({ service }: { service: Service }) {
  const lineup = service.lineup;
  const sermon = service.sermon;
  const steps = [
    {
      label: 'Lineup',
      done: lineup?.status === 'submitted' && lineup.songCount > 0,
      detail: !lineup || lineup.songCount === 0 ? 'Not started' : lineup.status === 'submitted' ? `${lineup.songCount} songs submitted` : 'Draft',
    },
    {
      label: 'Sermon',
      done: sermon?.status === 'submitted' && sermon.hasContent,
      detail: !sermon?.hasContent ? 'Not started' : sermon.status === 'submitted' ? 'Submitted' : 'Draft',
    },
    {
      label: 'Console',
      done: Boolean(service.syncedAt),
      detail: service.syncedAt ? `Synced ${timeAgo(service.syncedAt)}` : 'Not synced yet',
    },
  ];
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Ready for Sunday">
      {steps.map((step) => (
        <li key={step.label} className={`key overflow-hidden rounded-md ${step.done ? 'tally-ready' : 'tally-warn'}`}>
          <span className="flex items-center gap-1.5 px-3 pt-2">
            <span className={`size-2 rounded-full ${step.done ? 'bg-ready' : 'bg-warn'}`} />
            <span className={`text-xs font-bold ${step.done ? 'text-ready' : 'text-warn'}`}>{step.label}</span>
          </span>
          <span className="block truncate px-3 pt-0.5 pb-2 text-xs text-muted">{step.detail}</span>
        </li>
      ))}
    </ol>
  );
}

function NextService({ service }: { service: Service }) {
  const base = useChurchPath();
  const { can } = useAuth();
  const detail = useLiveLoad(() => api<ServiceDetail>(`${base}/services/${service.id}`), [base, service.id, service.lineup?.status, service.lineup?.songCount]);
  const songs = new Map(detail.data?.songs.map((s) => [s.id, s]));
  const entries = detail.data?.lineup?.entries ?? [];
  const leader = detail.data?.lineup?.leader?.name;
  const date = new Date(service.date);

  return (
    <Card
      title="Next service"
      className="lg:col-span-7"
      action={<span className="text-xs font-semibold text-muted">{daysUntil(service.date)}</span>}
    >
      <div className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-md bg-ink text-deck">
          <span className="text-[11px] font-bold uppercase">{date.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })}</span>
          <span className="text-xl leading-none font-bold tabular-nums">{date.getUTCDate()}</span>
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-ink">{service.title}</p>
          <p className="text-sm text-muted">
            {date.toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}
            {leader && ` · Led by ${leader}`}
          </p>
        </div>
      </div>

      <Readiness service={service} />

      {entries.length > 0 && (
        <ol className="key divide-y divide-deck-line rounded-md">
          {entries.map((entry, i) => {
            const song = songs.get(entry.songId);
            return (
              <li key={i} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-4 text-sm text-faint tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium text-ink">{song?.title ?? 'Removed song'}</span>
                <span className="min-w-8 rounded border border-deck-line px-1.5 py-0.5 text-center font-mono text-xs font-bold text-ink">{entry.key}</span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-auto flex flex-wrap gap-2">
        <Link to={`/services/${service.id}`} className="btn">
          Open chords
        </Link>
        {can('leader') && (
          <Link to={`/services/${service.id}/edit`} className="btn-ghost">
            {entries.length ? 'Edit lineup' : 'Build lineup'}
          </Link>
        )}
        {can('pastor') && (
          <Link to={`/services/${service.id}/sermon`} className="btn-ghost">
            {service.sermon?.hasContent ? 'Edit sermon' : 'Add sermon'}
          </Link>
        )}
      </div>
    </Card>
  );
}

function FeedPreview() {
  const base = useChurchPath();
  const feed = useLiveLoad(() => api<{ posts: Post[] }>(`${base}/posts`), [base], 30_000);
  const posts = feed.data?.posts.slice(0, 3) ?? [];

  return (
    <Card
      title="Team"
      className="lg:col-span-5"
      action={
        <Link to="/team" className="group inline-flex items-center gap-1 text-xs font-semibold text-ink">
          Open feed
          <ArrowIcon dir="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      }
    >
      <Composer compact onPosted={(post) => feed.setData((d) => ({ posts: [post, ...(d?.posts ?? [])] }))} />
      <ErrorText error={feed.error} />
      {feed.data && posts.length === 0 && <p className="text-sm text-muted">No posts yet. Say hello to the team.</p>}
      <ul className="space-y-3">
        {posts.map((post) => (
          <li key={post.id}>
            <Link to="/team" className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2 transition hover:bg-key">
              <Initials name={post.author.name} className="size-8 text-[11px]" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm">
                  <span className="font-semibold text-ink">{post.author.name}</span> <span className="text-faint">{timeAgo(post.createdAt)}</span>
                </span>
                <span className="line-clamp-2 text-sm text-muted">{post.body}</span>
                {(post.likeCount > 0 || post.comments.length > 0) && (
                  <span className="mt-0.5 block text-xs text-faint">
                    {[post.likeCount > 0 && `${post.likeCount} ${post.likeCount === 1 ? 'like' : 'likes'}`, post.comments.length > 0 && `${post.comments.length} ${post.comments.length === 1 ? 'comment' : 'comments'}`]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "just now", "2 min ago": when this data last arrived, kept current every 30 seconds. */
function useUpdatedAt(data: unknown): string | null {
  const [at, setAt] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (data) setAt(new Date().toISOString());
  }, [data]);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  return at ? timeAgo(at) : null;
}

/** Home: what this person needs to do this week, the next service, and the team feed. */
export function HomePage() {
  const base = useChurchPath();
  const { user, current, can } = useAuth();
  const roles = current?.roles ?? [];
  const list = useLiveLoad(() => api<{ services: Service[] }>(`${base}/services`), [base]);
  const invites = useLoad(
    () => (roles.includes('admin') ? api<{ invites: { acceptedBy: unknown[] }[] }>(`${base}/invites`) : Promise.resolve({ invites: [] })),
    [base, roles.includes('admin')],
  );
  const services = list.data?.services ?? [];
  const next = services[0];
  const openInvites = invites.data?.invites.filter((i) => i.acceptedBy.length === 0).length ?? 0;
  const todos = list.data ? todosFor(roles, services, openInvites) : [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const updatedAt = useUpdatedAt(list.data);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    return () => {
      window.removeEventListener('online', onNetwork);
      window.removeEventListener('offline', onNetwork);
    };
  }, []);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {greeting}, {user?.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-muted">{current?.church.name}</p>
        </div>
        {/* Like the console's status bar: is this live, and when did it last refresh. */}
        <p className="inline-flex items-center gap-3 text-xs text-muted" aria-live="polite">
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${online ? 'bg-ready' : 'bg-warn'}`} />
            {online ? 'Online' : 'Offline'}
          </span>
          {updatedAt && <span>Updated {updatedAt}</span>}
        </p>
      </header>

      <ErrorText error={list.error} />
      {!list.data && !list.error && <div className="glass h-72 animate-pulse rounded-2xl" aria-label="Loading" />}

      {list.data && (
        <div className="grid items-start gap-3 lg:grid-cols-12">
          <Card
            title="Your week"
            className="lg:col-span-12"
            action={
              <span className="flex flex-wrap justify-end gap-1">
                {roles.map((r) => (
                  <span key={r} className="rounded border border-deck-line px-1.5 py-0.5 text-[11px] font-medium text-muted">
                    {ROLE_TAG[r]}
                  </span>
                ))}
              </span>
            }
          >
            {todos.length === 0 ? (
              <p className="flex items-center gap-2.5 text-sm text-muted">
                <Check done />
                Nothing to do right now. You’re ready for Sunday.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {todos.map((todo, i) => {
                  const body = (
                    <>
                      <Check done={false} />
                      <span className="min-w-0 flex-1 text-sm font-medium text-ink">{todo.text}</span>
                      <span className="shrink-0 rounded border border-deck-line px-1.5 py-0.5 text-[11px] font-medium text-muted">{ROLE_TAG[todo.role]}</span>
                      {todo.to && <ArrowIcon dir="chevron-right" className="size-4 shrink-0 text-faint" />}
                    </>
                  );
                  return (
                    <li key={i}>
                      {todo.to ? (
                        <Link to={todo.to} className="key tally-warn flex items-center gap-3 rounded-md px-3 py-2.5 transition hover:brightness-[1.04] dark:hover:brightness-125">
                          {body}
                        </Link>
                      ) : (
                        <div className="key tally-warn flex items-center gap-3 rounded-md px-3 py-2.5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {next ? (
            <NextService service={next} />
          ) : (
            <Card title="Next service" className="lg:col-span-7">
              <p className="text-sm text-muted">
                {can('leader', 'pastor') ? 'Nothing is planned yet.' : 'Nothing is planned yet. Your worship leader will add the next service.'}
              </p>
              {can('leader', 'pastor') && (
                <Link to="/services" className="btn self-start">
                  Plan a service
                </Link>
              )}
            </Card>
          )}
          <FeedPreview />
        </div>
      )}
    </div>
  );
}
