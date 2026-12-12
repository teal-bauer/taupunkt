import { expect, test } from '@playwright/test'
import { mockOpenMeteo } from './weather'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

const NOW = new Date('2026-12-10T10:30:00+01:00').getTime()
const OUTDOOR: Record<number, { t: number; rh: number; pop?: number }> = {
  12: { t: 4, rh: 80 },
  13: { t: 2, rh: 70 },
  14: { t: 0, rh: 60, pop: 80 },
  15: { t: 6, rh: 80 },
  3: { t: -4, rh: 90 },
}

test('plan shows best and also-good hours, skips rain, reports night risk', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await mockOpenMeteo(page, (h) => OUTDOOR[h] ?? { t: 12, rh: 90 }, NOW)
  await page.goto('/#plan')
  await expect(page.getByText(/braucht es einen Ort/)).toBeVisible()

  await page.getByRole('link', { name: 'Raumluft eintragen' }).click()
  await page.getByRole('button', { name: 'Signal' }).click()
  await page.getByLabel('Ort suchen').fill('Leipzig')
  await page.getByRole('button', { name: /^Leipzig/ }).click()
  await page.getByLabel(/Temperatur/).fill('20')
  await page.getByLabel(/Luftfeuchte/).fill('60')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Plan' }).click()

  const summary = page.locator('.readout')
  await expect(summary).toContainText('Beste Zeit zum Lüften')
  await expect(summary).toContainText('13:00 Lüften, 5 Minuten')
  await expect(summary).toContainText('Auch gut: 12:00, 15:00')
  await expect(page.getByRole('img', { name: /Feuchteunterschied/ })).toBeVisible()
  await expect(page.getByText(/Am kältesten wird es gegen 03:00 mit -4,0 °C/)).toBeVisible()

  await page.getByText('Alle Stunden').click()
  const rows = page.getByRole('table').getByRole('row')
  await expect(rows).toHaveCount(26)
  await expect(rows.filter({ hasText: '14:00' })).toContainText('80 %')
})
