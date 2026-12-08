import { defineConfig } from 'vitest/config';

// Kept apart from vite.config.ts so tests don't run the PWA and alphaTab
// plugins. Tests cover pure helpers only, so they run in Node.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
});
