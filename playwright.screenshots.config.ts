import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  testDir: 'screenshots',
  use: { ...base.use, ...devices['Pixel 7'], deviceScaleFactor: 2, serviceWorkers: 'block' },
})
