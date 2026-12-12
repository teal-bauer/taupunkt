import type { BrowserContext, Page } from '@playwright/test'

const HOUR = 3_600_000
const berlinHour = (time: number) =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'Europe/Berlin',
    })
      .formatToParts(time)
      .find((p) => p.type === 'hour')?.value,
  )

/**
 * Serves an Open-Meteo response covering now - 1 h to now + 24 h. `hourly` gets the Berlin local
 * hour of each forecast hour.
 */
export async function mockOpenMeteo(
  page: Page | BrowserContext,
  hourly: (localHour: number) => { t: number; rh: number; pop?: number },
  now = Date.now(),
) {
  await page.route('https://api.open-meteo.com/**', async (route) => {
    const start = Math.floor(now / HOUR) * HOUR - HOUR
    const times = Array.from({ length: 26 }, (_, i) => start + i * HOUR)
    const values = times.map((time) => hourly(berlinHour(time)))
    await route.fulfill({
      json: {
        timezone: 'Europe/Berlin',
        hourly: {
          time: times.map((time) => time / 1000),
          temperature_2m: values.map((v) => v.t),
          relative_humidity_2m: values.map((v) => v.rh),
          precipitation_probability: values.map((v) => v.pop ?? 0),
        },
      },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
}

/** First run: choose a design, then enter indoor air that gives an `open` verdict for 3 °C / 80 %. */
export async function setUpLeipzig(page: Page, design = 'Papier und Tinte verwenden') {
  await page.getByRole('button', { name: design }).click()
  await page.getByLabel('Ort suchen').fill('Leipzig')
  await page.getByRole('button', { name: /^Leipzig/ }).click()
  await page.getByLabel(/Temperatur/).fill('21')
  await page.getByLabel(/Luftfeuchte/).fill('65')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  await page.getByRole('heading', { name: 'Jetzt lüften' }).waitFor()
}
