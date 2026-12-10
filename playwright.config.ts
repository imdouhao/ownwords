import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  // Each test drives the same real window, and the suite needs a build to exist.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list'
})
