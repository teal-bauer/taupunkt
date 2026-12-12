import { test, type Page } from '@playwright/test'
import { mockOpenMeteo, setUpLeipzig } from '../e2e/weather'

// README screenshots of our own UI: `pnpm screenshots` writes docs/screenshots/*.png.
test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

const NOW = new Date('2026-12-10T10:30:00+01:00').getTime()
const MIN = 60_000

/** A December day: mild and humid at night, drier around noon, a rain shower at 15:00. */
const outdoor = (h: number) => ({
  t: 2 + 5 * Math.sin(((h - 8) / 24) * 2 * Math.PI),
  rh: 70 + 15 * Math.cos(((h - 13) / 24) * 2 * Math.PI),
  pop: h === 15 ? 70 : 10,
})

async function seed(page: Page, mode: 'light' | 'dark') {
  const start = NOW - 3 * 60 * MIN
  await page.clock.install({ time: start })
  await mockOpenMeteo(page, outdoor, start)
  await page.goto('/')
  await page.locator('.welcome').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `docs/screenshots/themes-${mode}.png` })
  await setUpLeipzig(page)
  // One finished airing for the log, then a fresh reading at the screenshot time.
  await page.getByRole('button', { name: /Lüften starten/ }).click()
  await page.clock.fastForward(5 * MIN)
  await page.getByRole('button', { name: 'Fenster geschlossen' }).click()
  await page.getByRole('button', { name: 'Ausblenden' }).click()
  await mockOpenMeteo(page, outdoor, NOW)
  await page.clock.fastForward(170 * MIN)
  await page.getByLabel(/Temperatur/).fill('20,5')
  await page.getByLabel(/Luftfeuchte/).fill('62')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`screenshots (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await seed(page, colorScheme)
    for (const screen of ['now', 'plan', 'log', 'calculator', 'settings']) {
      await page.goto(`/#${screen}`)
      await page.locator('main h2').first().waitFor()
      await page.mouse.move(0, 0)
      await page.screenshot({ path: `docs/screenshots/${screen}-${colorScheme}.png` })
    }
  })
}
