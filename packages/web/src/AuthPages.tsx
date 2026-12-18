import { ROLE_LABELS, type Role } from '@shalom/shared';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, assetUrl, type MembershipSummary, type User } from './api';
import avatarMusician from './assets/avatar-musician.jpg';
import avatarPastor from './assets/avatar-pastor.jpg';
import { applyChurchTheme, useAuth, type ShalomAppKind } from './auth';
import { ErrorText } from './components/ErrorText';
import { ThemeToggle } from './theme';
import { useLoad } from './useLoad';

type AuthResponse = { token: string; user: User; memberships: MembershipSummary[] };

const APP_COPY: Record<
  ShalomAppKind,
  {
    avatar: string;
    portalLabel: string;
    heroPrefix: string;
    heroHighlight: string;
    heroBody: string;
    subtitle: string;
  }
> = {
  musician: {
    avatar: avatarMusician,
    portalLabel: 'Church team',
    heroPrefix: 'Simplify worship',
    heroHighlight: 'with your team.',
    heroBody: 'Lineups, chord charts, sermons and team news for everyone who serves on Sunday, in one place.',
    subtitle: 'Log in to your church team account',
  },
  pastor: {
    avatar: avatarPastor,
    portalLabel: 'Pastor Portal',
    heroPrefix: 'Prepare messages',
    heroHighlight: 'for Sunday.',
    heroBody: 'Organize sermon slides, main points, and bilingual scripture readings synced straight to the booth.',
    subtitle: 'Please login to your pastor portal',
  },
};

function BrandEmblem({ app, logo, name }: { app: ShalomAppKind; logo?: string | null; name?: string | null }) {
  return (
    <div className="inline-flex items-center justify-center gap-2.5">
      {logo ? (
        <img src={assetUrl(logo)} alt="" className="size-10 rounded-full border border-line object-cover shadow-xs" />
      ) : (
        <span
          className="flex size-10 items-center justify-center rounded-full bg-accent text-white shadow-[0_6px_18px_-4px_rgb(255_112_28/0.45)]"
          aria-hidden="true"
        >
          {app === 'pastor' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
              <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
            </svg>
          ) : (
            <svg viewBox="86 98 354 298" fill="currentColor" className="size-7">
              <path d="M216 270C176 226 136 178 104 136c40 20 80 54 118 100Z" opacity="0.72" />
              <path d="M384 194c-14-6-22-20-42-26-32-10-60 12-80 50-24-50-70-94-124-110 18 50 42 106 68 152-38 32-80 64-114 90 34 8 76-4 110-24-16 24-36 46-60 62 74 2 154-48 186-122 12-28 20-50 38-58 8-4 16-8 18-14Z" />
              <path d="M386 178c8-26 32-38 48-34-6 22-28 36-48 34Z" opacity="0.82" />
            </svg>
          )}
        </span>
      )}
      <div className="text-left">
        <span className="block text-lg leading-tight font-bold tracking-tight text-ink">{name || 'Shalom'}</span>
        <span className="block font-mono text-[10px] font-medium tracking-wider text-faint uppercase">
          {APP_COPY[app].portalLabel}
        </span>
      </div>
    </div>
  );
}

function HeroAvatar({ src }: { src: string }) {
  return (
    <div className="relative -mr-3 flex h-[162px] w-[142px] shrink-0 items-end justify-center self-end overflow-hidden sm:h-[190px] sm:w-[172px] lg:-mx-8 lg:mr-0 lg:mt-2 lg:h-[290px] lg:w-auto lg:self-stretch">
      <img
        src={src}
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

function AuthShell({
  title,
  subtitle,
  logo,
  churchName,
  heroHighlight,
  heroPrefix,
  heroBody,
  remembered = true,
  children,
}: {
  title: string;
  subtitle?: string;
  logo?: string | null;
  churchName?: string | null;
  heroHighlight?: string;
  heroPrefix?: string;
  heroBody?: string;
  /** Show the church this browser last signed into. Off when setting up a new church. */
  remembered?: boolean;
  children: ReactNode;
}) {
  const { app } = useAuth();
  const meta = APP_COPY[app];
  const cachedLogo = logo ?? (remembered ? localStorage.getItem('shalom.churchLogo') : null);
  const cachedChurch = churchName ?? (remembered ? localStorage.getItem('shalom.churchName') : null);

  return (
    <div className="relative flex min-h-dvh items-center justify-center p-3 sm:p-6 lg:p-10">
      <div className="glass-strong relative grid w-full max-w-[58rem] overflow-hidden rounded-[28px] p-2.5 sm:rounded-[32px] sm:p-4 lg:grid-cols-[1.02fr_1fr]">
        {/* Desktop theme toggle top-right */}
        <div className="absolute top-6 right-6 z-20 hidden lg:block">
          <ThemeToggle compact />
        </div>

        {/* Left (Desktop) / Top (Mobile): Warm Gradient Hero Panel */}
        <div className="hero-orange relative flex flex-row items-center justify-between gap-2 overflow-hidden rounded-[22px] px-4 pt-4 pb-0 sm:rounded-[24px] sm:px-7 sm:pt-7 lg:flex-col lg:items-stretch lg:justify-between lg:px-8 lg:pt-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-white/15 blur-2xl"
          />
          <div className="relative min-w-0 flex-1 space-y-2 pb-4 sm:space-y-3 sm:pb-6 lg:flex-none lg:pb-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/16 px-2.5 py-1 text-xs font-semibold tracking-tight text-white ring-1 ring-white/20">
              <svg viewBox="86 98 354 298" fill="currentColor" className="size-4.5" aria-hidden="true">
                <path d="M216 270C176 226 136 178 104 136c40 20 80 54 118 100Z" opacity="0.72" />
                <path d="M384 194c-14-6-22-20-42-26-32-10-60 12-80 50-24-50-70-94-124-110 18 50 42 106 68 152-38 32-80 64-114 90 34 8 76-4 110-24-16 24-36 46-60 62 74 2 154-48 186-122 12-28 20-50 38-58 8-4 16-8 18-14Z" />
                <path d="M386 178c8-26 32-38 48-34-6 22-28 36-48 34Z" opacity="0.82" />
              </svg>
              <span>Shalom</span>
            </div>
            <h2 className="text-[1.18rem] leading-[1.16] font-bold tracking-[-0.03em] text-white sm:text-2xl lg:text-[2rem] xl:text-[2.15rem]">
              {heroPrefix ?? meta.heroPrefix}
              <br />
              <span className="relative inline-block">
                {heroHighlight ?? meta.heroHighlight}
                <svg
                  viewBox="0 0 210 14"
                  fill="none"
                  className="absolute -bottom-1.5 left-0 w-full lg:-bottom-2"
                  aria-hidden="true"
                >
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
            <p className="hidden max-w-xs text-sm leading-relaxed text-white/90 sm:block">{heroBody ?? meta.heroBody}</p>
            <p className="max-w-[11.5rem] text-xs leading-snug text-white/90 sm:hidden">{meta.portalLabel}</p>
          </div>

          <HeroAvatar src={meta.avatar} />
        </div>

        {/* Right (Desktop) / Bottom (Mobile): Clean Centered Form Column */}
        <div className="relative flex flex-col justify-center px-4 pt-6 pb-6 sm:px-10 sm:py-10 lg:py-12">
          {/* Mobile theme toggle tucked cleanly above form */}
          <div className="absolute top-4 right-3 z-20 lg:hidden">
            <ThemeToggle compact />
          </div>

          <div className="mx-auto w-full max-w-[21.5rem] space-y-5 sm:space-y-6">
            <div className="space-y-4 text-center">
              <BrandEmblem app={app} logo={cachedLogo} name={cachedChurch} />
              <div className="space-y-1">
                <h1 className="text-[1.7rem] leading-tight font-bold tracking-[-0.025em] text-ink">{title}</h1>
                {(subtitle ?? meta.subtitle) && (
                  <p className="text-xs text-muted sm:text-[13px]">{subtitle ?? meta.subtitle}</p>
                )}
              </div>
            </div>

            <div className="space-y-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function useSubmit(send: (form: FormData) => Promise<AuthResponse>) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      signIn(await send(new FormData(e.currentTarget)));
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, onSubmit };
}

function PasswordField({ autoComplete, placeholder = 'Password' }: { autoComplete: 'current-password' | 'new-password'; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <label className="sr-only" htmlFor={autoComplete}>
        Password
      </label>
      <input
        id={autoComplete}
        name="password"
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        minLength={autoComplete === 'new-password' ? 8 : undefined}
        required
        className="field pr-11"
      />
      <button
        type="button"
        aria-label={show ? 'Hide password' : 'Show password'}
        onClick={() => setShow((v) => !v)}
        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-faint transition hover:text-ink"
      >
        {show ? (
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
  );
}

function NameEmailFields() {
  return (
    <>
      <div>
        <label className="sr-only" htmlFor="name">
          Your name
        </label>
        <input id="name" name="name" autoComplete="name" placeholder="Your full name" required className="field" />
      </div>
      <div>
        <label className="sr-only" htmlFor="email">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" placeholder="Email address" spellCheck={false} required className="field" />
      </div>
    </>
  );
}

export function LoginPage() {
  const { error, busy, onSubmit } = useSubmit((form) =>
    api<AuthResponse>('/auth/login', { body: { email: form.get('email'), password: form.get('password') } }),
  );
  return (
    <AuthShell title="Welcome Back">
      <form onSubmit={onSubmit} className="space-y-3.5">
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
            className="field"
          />
        </div>
        <PasswordField autoComplete="current-password" />
        <p className="text-right text-[11px] text-faint">Joining a team? Use your invite link</p>
        <ErrorText error={error} />
        <button className="btn h-11 w-full rounded-xl text-sm font-semibold" disabled={busy}>
          {busy ? 'Signing in…' : 'Login'}
        </button>
      </form>

      <div className="flex items-center gap-3 pt-1">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-medium text-faint">New church?</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <p className="text-center text-xs text-muted">
        Setting up for Sunday?{' '}
        <Link to="/register" className="font-semibold text-accent-ink hover:underline">
          Create your church
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { error, busy, onSubmit } = useSubmit((form) =>
    api<AuthResponse>('/auth/register', {
      body: {
        name: form.get('name'),
        email: form.get('email'),
        password: form.get('password'),
        churchName: form.get('churchName'),
        location: form.get('location') || undefined,
      },
    }),
  );
  return (
    <AuthShell
      remembered={false}
      title="Set up your church"
      subtitle="Create your team workspace"
      heroPrefix="Unite your team in"
      heroHighlight="minutes."
      heroBody="Give musicians, pastors, and your projector booth one shared place for Sunday services."
    >
      <form onSubmit={onSubmit} className="space-y-3">
        <NameEmailFields />
        <PasswordField autoComplete="new-password" placeholder="Password (8+ characters)" />
        <div>
          <label className="sr-only" htmlFor="churchName">
            Church name
          </label>
          <input id="churchName" name="churchName" autoComplete="organization" placeholder="Church name" required className="field" />
        </div>
        <div>
          <label className="sr-only" htmlFor="location">
            Location (optional)
          </label>
          <input id="location" name="location" autoComplete="address-level2" placeholder="City or campus (optional)" className="field" />
        </div>
        <ErrorText error={error} />
        <button className="btn h-11 w-full rounded-xl text-sm font-semibold" disabled={busy}>
          {busy ? 'Creating…' : 'Create church'}
        </button>
      </form>
      <p className="border-t border-line pt-4 text-center text-xs text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-accent-ink hover:underline">
          Login
        </Link>
      </p>
    </AuthShell>
  );
}

interface InvitePreview {
  church: { name: string; logoSquareUrl?: string | null; brandColor?: string | null };
  roles: Role[];
  usable: boolean;
}

export function JoinPage() {
  const { code = '' } = useParams();
  const { app, user, refresh, signIn } = useAuth();
  const navigate = useNavigate();
  const invite = useLoad(() => api<InvitePreview>(`/invites/${code}`), [code]);
  const consoleLink = `shalom://join/${code}`;
  const isOperatorInvite = Boolean(invite.data?.usable && invite.data.roles.every((r) => r === 'operator'));
  // Projector operators join inside the console app, not on the web: hand the invite straight to it.
  useEffect(() => {
    if (isOperatorInvite) window.location.href = consoleLink;
  }, [isOperatorInvite, consoleLink]);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);

  if (invite.error) {
    return (
      <AuthShell title="Invite not found" subtitle="Check with your church admin">
        <ErrorText error={invite.error} />
      </AuthShell>
    );
  }
  if (!invite.data) {
    return (
      <AuthShell title="Checking invite…" subtitle="Loading your church invitation">
        <div className="h-24 animate-pulse rounded-xl bg-subtle" />
      </AuthShell>
    );
  }
  const { church, roles, usable } = invite.data;
  applyChurchTheme(church.brandColor);
  if (isOperatorInvite) {
    return (
      <AuthShell
        title={`Join ${church.name}`}
        subtitle="Role: Projector operator"
        logo={church.logoSquareUrl}
        churchName={church.name}
        heroPrefix="Welcome to"
        heroHighlight={church.name}
        heroBody="Your invite opens in the Shalom Projector Console on the booth laptop."
      >
        <div className="space-y-3">
          <a href={consoleLink} className="btn flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold">
            Open Shalom Console
          </a>
          <p className="text-center text-xs text-muted">
            Don't have the console yet?{' '}
            <a href={assetUrl('/api/updates/download')} className="font-semibold text-accent-ink hover:underline">
              Download it for Windows
            </a>
            , install it, then click Open Shalom Console again.
          </p>
        </div>
      </AuthShell>
    );
  }
  const finishJoin = () => navigate('/', { replace: true });

  const onCreateAndJoin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setJoinBusy(true);
    setJoinError(null);
    const form = new FormData(e.currentTarget);
    try {
      const res = await api<AuthResponse>('/auth/register', {
        body: { name: form.get('name'), email: form.get('email'), password: form.get('password'), inviteCode: code },
      });
      signIn(res);
      finishJoin();
    } catch (err) {
      setJoinError((err as Error).message);
    } finally {
      setJoinBusy(false);
    }
  };

  return (
    <AuthShell
      title={`Join ${church.name}`}
      subtitle={`Role${roles.length > 1 ? 's' : ''}: ${roles.map((r) => ROLE_LABELS[r]).join(', ')}`}
      logo={church.logoSquareUrl}
      churchName={church.name}
      heroPrefix="Welcome to"
      heroHighlight={church.name}
      heroBody="Accept your invite to see what's planned for Sunday and what's yours to do."
    >
      {!usable ? (
        <ErrorText error="This invite link has expired or is no longer valid. Ask your admin for a new one." />
      ) : user ? (
        <div className="space-y-4">
          <ErrorText error={acceptError} />
          <button
            className="btn h-11 w-full rounded-xl text-sm font-semibold"
            onClick={() =>
              api(`/invites/${code}/accept`, { method: 'POST' })
                .then(refresh)
                .then(finishJoin, (e: Error) => setAcceptError(e.message))
            }
          >
            Join as {user.name}
          </button>
        </div>
      ) : (
        <>
          <form onSubmit={onCreateAndJoin} className="space-y-3">
            <NameEmailFields />
            <PasswordField autoComplete="new-password" placeholder="Create password (8+ chars)" />
            <ErrorText error={joinError} />
            <button className="btn h-11 w-full rounded-xl text-sm font-semibold" disabled={joinBusy}>
              {joinBusy ? 'Joining…' : 'Create account and join'}
            </button>
          </form>
          <p className="border-t border-line pt-4 text-center text-xs text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-accent-ink hover:underline">
              Login
            </Link>
            , then open this link again.
          </p>
        </>
      )}
    </AuthShell>
  );
}
