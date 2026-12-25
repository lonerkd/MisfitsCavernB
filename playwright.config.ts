import { defineConfig, devices } from '@playwright/test';
import { trustPushStandIn } from './e2e/support/push-tls';

// e2e/push.spec.ts stands in a device over HTTPS; the app it starts must trust that certificate.
trustPushStandIn();

// Default: test the branch under a locally built/served instance, started by
// webServer below. PLAYWRIGHT_BASE_URL overrides this to point at a deployed
// URL (e.g. a Vercel preview or production) for a manual smoke check — that
// override (or E2E_BASE_URL, the staging app; see e2e/support/stack.ts) skips webServer entirely, so it never double-starts a server
// against a URL that's already live.
const baseURL = process.env.PLAYWRIGHT_BASE_URL || process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    // Escape hatch for local machines whose installed Playwright browser
    // doesn't match the pinned headless-shell build (e.g. only a full
    // Chromium binary is available). Unset by default; CI never sets it.
    launchOptions: process.env.MC_LOCAL_CHROMIUM ? { executablePath: process.env.MC_LOCAL_CHROMIUM } : undefined,
    // A headless browser reports a LIGHT device, and with no saved choice the suite now follows it (Paper). The journeys were
    // written against Misfit and the accessibility spec checks it, so they run on a dark device; e2e/theme-default.spec.ts
    // covers the light one.
    colorScheme: 'dark',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL || process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run build && npm run start',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        // A cold production build alone can pass two minutes on a shared runner (smoke run 50957880835, 2026-12-22).
        timeout: 300_000,
      },
});
