import { hasAnyRole, type Role } from '@setflow/shared';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, tokenStore, type MembershipSummary, type User } from './api';

export type SetflowAppKind = 'musician' | 'pastor';

interface AuthState {
  app: SetflowAppKind;
  user: User | null;
  memberships: MembershipSummary[];
  /** The church being worked in. MVP: the first membership, or the one picked last. */
  current: MembershipSummary | null;
  loading: boolean;
  signIn: (data: { token: string; user: User; memberships: MembershipSummary[] }) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
}

export const DEFAULT_BRAND_COLOR = '#ff7324';

function isBrightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  return lum > 0.42;
}

/** Apply a church's brand colour across all dynamic theme tokens, or reset to the Setflow login base. */
export function applyChurchTheme(brandColor?: string | null) {
  const hex = brandColor && /^#[0-9a-fA-F]{6}$/.test(brandColor.trim()) ? brandColor.trim() : DEFAULT_BRAND_COLOR;
  const fg = isBrightHex(hex) ? '#14171f' : '#ffffff';
  const root = document.documentElement;
  root.style.setProperty('--church', hex);
  root.style.setProperty('--church-ink', fg);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', hex);
}
export const AuthContext = createContext<AuthState | null>(null);
const CHURCH_KEY = 'setflow.church';
const ME_KEY = 'setflow.me';
const LOGO_CACHE_KEY = 'setflow.churchLogo';
const NAME_CACHE_KEY = 'setflow.churchName';

export function AuthProvider({ app = 'musician', children }: { app?: SetflowAppKind; children: ReactNode }) {
  const cached = JSON.parse(localStorage.getItem(ME_KEY) ?? 'null') as { user: User; memberships: MembershipSummary[] } | null;
  const [user, setUser] = useState<User | null>(tokenStore.get() ? (cached?.user ?? null) : null);
  const [memberships, setMemberships] = useState<MembershipSummary[]>(cached?.memberships ?? []);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()) && !cached);

  const apply = useCallback((data: { user: User; memberships: MembershipSummary[] }) => {
    setUser(data.user);
    setMemberships(data.memberships);
    localStorage.setItem(ME_KEY, JSON.stringify({ user: data.user, memberships: data.memberships }));
  }, []);

  const signOut = useCallback(() => {
    tokenStore.set(null);
    localStorage.removeItem(ME_KEY);
    setUser(null);
    setMemberships([]);
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) return;
    try {
      apply(await api<{ user: User; memberships: MembershipSummary[] }>('/auth/me'));
    } catch (error) {
      if ((error as { status?: number }).status === 401) signOut();
    } finally {
      setLoading(false);
    }
  }, [apply, signOut]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const current = memberships.find((m) => m.church.id === localStorage.getItem(CHURCH_KEY)) ?? memberships[0] ?? null;

  useEffect(() => {
    applyChurchTheme(user && current ? current.church.brandColor : null);
    if (current?.church.name) localStorage.setItem(NAME_CACHE_KEY, current.church.name);
    if (current?.church.logoSquareUrl) {
      localStorage.setItem(LOGO_CACHE_KEY, current.church.logoSquareUrl);
    } else if (current) {
      localStorage.removeItem(LOGO_CACHE_KEY);
    }
  }, [user, current]);

  const value: AuthState = {
    app,
    user,
    memberships,
    current,
    loading,
    signIn: (data) => {
      tokenStore.set(data.token);
      apply(data);
    },
    signOut,
    refresh,
    can: (...roles) => Boolean(current && hasAnyRole(current.roles, roles)),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs AuthProvider');
  return auth;
}

export function selectChurch(churchId: string) {
  localStorage.setItem(CHURCH_KEY, churchId);
  location.reload();
}

/** Path prefix for the current church's API routes. */
export function useChurchPath(): string {
  const { current } = useAuth();
  return `/churches/${current?.church.id ?? ''}`;
}
