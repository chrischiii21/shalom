import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Loaded from file:// by Electron, so assets use relative paths.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] });
