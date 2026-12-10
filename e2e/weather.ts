import type { Page } from '@playwright/test'

const HOUR = 3_600_000

/** Serves an Open-Meteo response covering now - 1 h to now + 24 h from the given outdoor values. */
export async function mockOpenMeteo(
  page: Page,
  hourly: (offset: number) => { t: number; rh: number; pop?: number },
) {
  await page.route('https://api.open-meteo.com/**', async (route) => {
    const start = Math.floor(Date.now() / HOUR) * HOUR - HOUR
    const offsets = Array.from({ length: 26 }, (_, i) => i - 1)
    const values = offsets.map(hourly)
    await route.fulfill({
      json: {
        timezone: 'Europe/Berlin',
        hourly: {
          time: offsets.map((o) => (start + (o + 1) * HOUR) / 1000),
          temperature_2m: values.map((v) => v.t),
          relative_humidity_2m: values.map((v) => v.rh),
          precipitation_probability: values.map((v) => v.pop ?? 0),
        },
      },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
}
