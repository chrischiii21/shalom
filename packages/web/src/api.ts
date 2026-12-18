import type { Role } from '@shalom/shared';

const BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'shalom.token';

/** Files the API serves (e.g. /uploads/logo.png) live on the API host, not on the web app's. */
export const assetUrl = (url: string) => (url.startsWith('/') ? `${BASE}${url}` : url);

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string | null) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Call the Shalom API. Throws ApiError with the server's plain-sentence message. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Shalom. Check your internet connection.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = Array.isArray(data.details) && data.details[0]?.message ? `: ${data.details[0].message}` : '';
    throw new ApiError(res.status, (data.error ?? 'Something went wrong') + detail);
  }
  return data as T;
}

export interface Church {
  id: string;
  name: string;
  location?: string;
  timezone?: string;
  logoSquareUrl?: string | null;
  logoWideUrl?: string | null;
  brandColor?: string | null;
  ccliLicenseNumber?: string;
}

export interface MembershipSummary {
  church: Pick<Church, 'id' | 'name' | 'logoSquareUrl' | 'brandColor'>;
  roles: Role[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  lastLoginAt?: string | null;
}

export interface SectionSummary {
  id: string;
  label: string;
  type: string;
}

export interface Song {
  id: string;
  title: string;
  artist?: string;
  originalKey: string;
  bpm?: number;
  timeSig?: string;
  chordPro?: string;
  sections: SectionSummary[];
  defaultFlow: string[];
  ccliNumber?: string;
  tags: string[];
}

export interface LineupEntry {
  songId: string;
  key: string;
  flow: string[];
  notes?: string;
}

export interface Lineup {
  id: string;
  status: 'draft' | 'submitted';
  notes?: string;
  leaderId?: string;
  leader?: { id: string; name: string } | null;
  submittedAt?: string;
  entries: LineupEntry[];
  updatedAt: string;
}

export interface Service {
  id: string;
  date: string;
  title: string;
  status: string;
  lineup?: { status: string; songCount: number } | null;
  sermon?: { status: 'draft' | 'submitted'; mode: string; hasContent: boolean } | null;
  /** When the projector console last downloaded this service. */
  syncedAt?: string | null;
}

/** A post on the church's team feed. */
export interface Post {
  id: string;
  author: { id: string; name: string };
  body: string;
  createdAt: string;
  likeCount: number;
  liked: boolean;
  comments: { author: { id: string; name: string }; body: string; createdAt: string }[];
}

export interface ServiceDetail {
  service: Service;
  lineup: Lineup | null;
  songs: Song[];
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
