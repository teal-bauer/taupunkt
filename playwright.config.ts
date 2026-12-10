import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    ...devices['Pixel 7'],
    // Only e2e/pwa.spec.ts runs with the service worker, so route mocks see every request elsewhere.
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'pnpm build && pnpm preview --host 127.0.0.1 --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: !process.env.CI,
  },
})
