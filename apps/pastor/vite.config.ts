import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// @ts-expect-error plain JS helper shared by the web apps
import { buildInfo } from '../../scripts/build-info.mjs';

export default defineConfig({
  // Version line and "What's new" notes (only commits touching these folders).
  define: buildInfo(['apps/pastor', 'packages/web', 'packages/shared']),
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    // The API runs on :4000 in development; converted slides are served from /uploads.
    proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' },
  },
});
