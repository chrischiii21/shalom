import type { BibleData, DeckSlide } from '@shalom/shared';
import type { LiveState } from './slides';

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export interface ConsoleBehaviorSettings {
  previewFirst: boolean;
  transition: 'cut' | 'fade';
  fadeMs: number;
}

export interface MediaItem {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  addedAt: string;
}

export interface StoreState {
  apiUrl: string;
  loggedIn: boolean;
  /** Installed console version, e.g. 0.1.7. */
  version: string;
  /** A downloaded update waiting to install, if any. */
  updateReady: string | null;
  /** Invite code from a shalom://join/<code> link, until it is used or dismissed. */
  pendingInvite: string | null;
  /** What changed in this version (commit subjects, baked in by CI). */
  releaseNotes: string[];
  /** The last version whose release notes were dismissed on this console. */
  seenVersion?: string;
  user?: { id: string; name: string; email: string } | null;
  memberships?: { church: { id: string; name: string; logoSquareUrl?: string | null; brandColor?: string | null }; roles: string[] }[];
  churchId?: string;
  services: Record<string, ServiceBundle>;
  /** Each church's whole song library, saved at sync for offline search. */
  libraries?: Record<string, Song[]>;
  /** ISO timestamp when each church's song library was last synced. */
  librariesSyncedAt?: Record<string, string>;
  /** Unified projector slide theme across all services on this console. */
  theme: Partial<SlideTheme>;
  /** Unified console workflow & transition settings across all services. */
  consoleSettings?: Partial<ConsoleBehaviorSettings>;
  /** Backgrounds chosen for single entries, keyed `song:<id>`, `sermon` or `announcements`. */
  entryThemes?: Record<string, Partial<SlideTheme>>;
  /** Imported background images and motion videos cached locally on disk. */
  mediaLibrary?: MediaItem[];
  uiTheme?: 'light' | 'dark';
}

export interface SlideTheme {
  backgroundType: 'color' | 'gradient' | 'image' | 'video';
  background: string;
  textColor: string;
  fontFamily: string;
  fontSize: number;
  showCornerLogo: boolean;
  layout?: 'center' | 'lower-third' | 'editorial';
  textShadow?: boolean;
  glassBackdrop?: boolean;
  overlayOpacity?: number;
  presetId?: string;
}

export interface Song {
  id: string;
  title: string;
  artist?: string;
  originalKey: string;
  chordPro: string;
  ccliNumber?: string;
  defaultFlow?: string[];
  tags?: string[];
}

export interface ServiceBundle {
  service: { id: string; date: string; title: string; order: { kind: 'lineup' | 'sermon' | 'announcement' | 'song'; refId: string }[] };
  lineup: { id: string; status: string; entries: { songId: string; key: string; flow: string[] }[] } | null;
  songs: Song[];
  sermon: {
    id: string;
    title?: string;
    speaker?: string;
    mode: 'deck' | 'slides' | 'verses';
    deckSlides?: DeckSlide[];
    slideImages: string[];
    verses: { ref: string; translations: string[] }[];
    mainPoints: string[];
    status: string;
  } | null;
  announcement: { id: string; slides: { title?: string; body?: string }[] } | null;
  church: { id: string; name: string; logoSquareUrl?: string; logoWideUrl?: string; brandColor?: string; ccliLicenseNumber?: string; slideTheme: SlideTheme };
  changedAt: string;
  syncedAt: string;
}

interface Bridge {
  store: { get(): Promise<StoreState>; patch(patch: Partial<StoreState>): Promise<void> };
  api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>>;
  login(input: { apiUrl: string; email: string; password: string }): Promise<ApiResult<never>>;
  register(input: { name: string; email: string; password: string }): Promise<ApiResult<never>>;
  invite: { onOpen(fn: (code: string) => void): void; set(code: string): Promise<void>; accept(): Promise<ApiResult<never>>; dismiss(): Promise<void> };
  logout(): Promise<void>;
  sync(churchId: string, serviceId: string): Promise<ApiResult<ServiceBundle>>;
  syncSongs?(churchId: string): Promise<ApiResult<{ songs: Song[]; syncedAt: string }>>;
  loadBibles(): Promise<BibleData[]>;
  media?: {
    import(): Promise<{ canceled: boolean; added: MediaItem[]; mediaLibrary?: MediaItem[] }>;
    remove(id: string): Promise<MediaItem[]>;
  };
  output: { open(): Promise<void>; close(): Promise<void> };
  onOutputClosed(fn: () => void): void;
  update: { onReady(fn: (version: string) => void): void; install(): Promise<void> };
  live: { set(state: LiveState): void; get(): Promise<LiveState>; onUpdate(fn: (state: LiveState) => void): void };
}

declare global {
  interface Window {
    shalom: Bridge;
  }
}

export const bridge = window.shalom;
