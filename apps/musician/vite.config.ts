import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// @ts-expect-error plain JS helper shared by the web apps
import { buildInfo } from '../../scripts/build-info.mjs';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Version line and "What's new" notes (only commits touching these folders).
  define: buildInfo(['apps/musician', 'packages/web', 'packages/shared']),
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
