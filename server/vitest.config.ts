import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});
