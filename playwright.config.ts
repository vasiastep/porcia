import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'
import { TEST_URI, testDatabaseName } from './tests/support/database'

// Workers load this file again, so the values of the run live in the environment.
process.env.E2E_DB ??= testDatabaseName()
process.env.E2E_PASSWORD ??= randomBytes(16).toString('hex')

const PORT = 3100
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  // All tests share one owner and one database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium-390', use: { ...devices['Desktop Chrome'], ...phone } },
    { name: 'webkit-390', use: { ...devices['iPhone 14'], ...phone } },
  ],
  webServer: {
    command: `npm run build && npm start -- --port ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { MONGODB_URI: TEST_URI, MONGODB_DB: process.env.E2E_DB },
  },
})
