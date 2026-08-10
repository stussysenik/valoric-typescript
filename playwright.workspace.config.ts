import { defineConfig, devices } from '@playwright/test';

// The workspace shell is pure TypeScript served by `pnpm dev` (vite on 5175)
// from repo-root index.html. No build/WASM step: reuse the running dev server
// when present, start one otherwise. Scoped to workspace specs so the launch
// config (port 4176) does not pick these up.
export default defineConfig({
  testDir: './e2e',
  testMatch: /workspace\.spec\.ts$/,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: 'http://localhost:5175/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5175/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
    },
  ],
});
