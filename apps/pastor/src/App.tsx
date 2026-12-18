import { useEffect } from 'react';

/** Where the merged Shalom web app lives. Pastors now use it too. */
const APP_URL =
  import.meta.env.VITE_MUSICIAN_URL || `${window.location.protocol}//${window.location.hostname}:5173`;

/** The same page in the merged app: a service here was its sermon editor. */
export function targetPath(path: string): string {
  const service = path.match(/^\/services\/([^/]+)\/?$/);
  if (service) return `/services/${service[1]}/sermon`;
  if (path.startsWith('/join/') || path === '/register') return path;
  return '/';
}

/**
 * The pastor portal has moved into the main Shalom web app.
 * This app only forwards old bookmarks and links there.
 */
export function App() {
  const target = `${APP_URL.replace(/\/$/, '')}${targetPath(window.location.pathname)}${window.location.search}`;

  useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 text-center">
      <div className="card max-w-sm space-y-3">
        <p className="font-semibold text-ink">The pastor portal has moved into the Shalom app.</p>
        <p className="text-sm text-muted">Sermons are now under Services, next to the lineup.</p>
        <a href={target} className="btn">
          Open Shalom
        </a>
      </div>
    </main>
  );
}
