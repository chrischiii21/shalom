import { execSync } from 'node:child_process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Shown in the app so you can tell which build is live: version · commit · build date.
const commit = (process.env.WORKERS_CI_COMMIT_SHA || execSync('git rev-parse HEAD', { encoding: 'utf8' })).trim().slice(0, 7);
const appVersion = `${process.env.npm_package_version ?? '0.0.0'} · ${commit} · ${new Date().toISOString().slice(0, 10)}`;

export default defineConfig({
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion) },
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    // The API runs on :4000 in development; converted slides are served from /uploads.
    proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' },
  },
});
