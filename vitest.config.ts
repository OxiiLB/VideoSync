import { defineConfig, configDefaults } from 'vitest/config';

// One Vitest run covers every workspace: packages/*, server and app.
// End-to-end tests live in e2e/ and run with Playwright instead.
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, 'e2e/**', '**/.output/**', '**/.wxt/**'],
  },
});
