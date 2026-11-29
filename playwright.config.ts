import { defineConfig } from '@playwright/test';

// End-to-end tests load the built extension (app/.output/chrome-mv3) into
// Chromium, so run `npm run build` first (`npm run test:e2e` does both).
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
});
