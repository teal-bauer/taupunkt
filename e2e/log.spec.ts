import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

const NOW = new Date('2026-12-10T18:00:00+01:00').getTime()
const H = 3_600_000
const room = {
  id: 'r1',
  name: 'Schlafzimmer',
  area: 14,
  height: 2.5,
  wallClass: 'standard',
  measuredSurfaceT: null,
  calibration: 1,
  lastMeasurement: null,
}
const airing = (id: string, time: number, litres: number, rh: number) => ({
  kind: 'airing',
  id,
  time,
  roomId: 'r1',
  indoor: { t: 20, rh },
  outdoor: { t: 4, rh: 85 },
  verdict: 'open',
  plannedMinutes: 5,
  actualMinutes: 5,
  litres,
})
const measurement = (id: string, time: number, rh: number) => ({
  kind: 'measurement',
  id,
  time,
  roomId: 'r1',
  indoor: { t: 21, rh },
})
const log = [
  airing('a1', NOW - 2 * H, 0.12, 65),
  measurement('m1', NOW - 3 * H, 70),
  airing('a2', NOW - 72 * H, 0.3, 55),
  measurement('m2', NOW - 240 * H, 80),
]

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await page.addInitScript(
    ([room, log]) => {
      if (localStorage.getItem('dp:v1:log')) return
      const put = (key: string, data: unknown) =>
        localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, data }))
      put('dp:v1:settings', {
        place: { name: 'Leipzig', country: 'DE', lat: 51.34, lon: 12.37 },
        activeRoomId: 'r1',
      })
      put('dp:v1:rooms', [room])
      put('dp:v1:log', log)
    },
    [room, log] as const,
  )
  await page.route('https://api.open-meteo.com/**', (route) => route.abort())
})

test('log shows the weekly summary, filters and entries', async ({ page }) => {
  await page.goto('/#log')
  const stats = page.getByRole('definition')
  await expect(stats.nth(0)).toHaveText('≈ 0,42 l')
  await expect(stats.nth(1)).toHaveText('2')
  await expect(stats.nth(2)).toHaveText('3')
  await expect(page.getByText('Stunden über 60\u00a0%')).toBeVisible()

  const items = page.getByRole('listitem').filter({ hasText: 'Schlafzimmer' })
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('5 von 5 Minuten gelüftet, etwa 0,12 Liter Wasser')
  await page.getByRole('button', { name: 'Alle' }).click()
  await expect(items).toHaveCount(4)
})

test('exports JSON and CSV', async ({ page }) => {
  await page.goto('/#log')
  const [json] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sicherung (JSON)' }).click(),
  ])
  expect(json.suggestedFilename()).toBe('taupunkt-2026-12-10.json')
  const backup = JSON.parse(readFileSync(await json.path(), 'utf8'))
  expect(backup.format).toBe('taupunkt-export')
  expect(backup.log.data).toHaveLength(4)

  const [csv] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Tabelle (CSV)' }).click(),
  ])
  const lines = readFileSync(await csv.path(), 'utf8')
    .trim()
    .split('\r\n')
  expect(lines).toHaveLength(5)
  expect(lines[4]).toBe('2026-12-10T15:00:00.000Z,Schlafzimmer,airing,20,65,4,85,open,5,5,0.12')
})

test('print view has title, place, table and estimate note', async ({ page }) => {
  await page.goto('/#log')
  await page.getByRole('button', { name: 'Alle' }).click()
  await page.setViewportSize({ width: 794, height: 1123 })
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { name: 'Taupunkt: Lüftungsprotokoll' })).toBeVisible()
  await expect(page.getByText(/Erstellt am 10\.12\.26, 18:00, Ort: Leipzig/)).toBeVisible()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(5)
  await expect(page.getByText(/Wassermengen sind Schätzungen/)).toBeVisible()
  await expect(page.getByRole('navigation')).toBeHidden()
})
