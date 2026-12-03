import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  clean: true,
  sourcemap: true,
  // @setflow/shared ships TypeScript source, so bundle it into the server build.
  noExternal: ['@setflow/shared'],
});
