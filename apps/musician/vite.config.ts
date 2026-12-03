import { execSync } from 'node:child_process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Shown in the app so you can tell which build is live: version · commit · build date.
const commit = (process.env.WORKERS_CI_COMMIT_SHA || execSync('git rev-parse HEAD', { encoding: 'utf8' })).trim().slice(0, 7);
const appVersion = `${process.env.npm_package_version ?? '0.0.0'} · ${commit} · ${new Date().toISOString().slice(0, 10)}`;

export default defineConfig({
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // ponytail: generic icon; the church logo as the home-screen icon needs a per-church manifest from the API.
      manifest: {
        name: 'Shalom',
        short_name: 'Shalom',
        description: 'Lineups, chords and keys for the worship team',
        theme_color: '#c85a24',
        background_color: '#f5f3ee',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//] },
    }),
  ],
  server: {
    port: 5173,
    // The API runs on :4000 in development (pnpm dev at the repo root).
    proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' },
  },
});
