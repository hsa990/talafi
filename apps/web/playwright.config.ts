import { defineConfig, devices } from '@playwright/test';
/**
 * E2E against the running local stack (npm run dev). globalSetup resets ONLY the synthetic demo tenant,
 * because these tests write to it (plans, cases, counts). Run `npm run demo:reset` again before a live demo.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: '../../artifacts/test-report/e2e.json' }]],
  globalSetup: './tests/e2e/global-setup.ts',
  // E2E_URL runs the suite against an already-running server, e.g. the production build from `npm start`.
  use: { baseURL: process.env.E2E_URL ?? 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_URL ? undefined : { command: 'npx next dev --port 3000', url: 'http://localhost:3000/demo', reuseExistingServer: true, timeout: 120_000 },
});
