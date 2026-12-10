import { expect, test, type Page } from '@playwright/test'
import { mockOpenMeteo } from './weather'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

const NOW = new Date('2026-12-10T10:30:00+01:00').getTime()
const MIN = 60_000

async function setup(page: Page) {
  await page.clock.install({ time: NOW })
  // Cold, fairly dry outdoor air all day: verdict "open", 5 minutes.
  await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }), NOW)
  await page.addInitScript(() => {
    if (localStorage.getItem('dp:v1:settings')) return
    localStorage.setItem(
      'dp:v1:settings',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          place: {
            name: 'Leipzig',
            country: 'DE',
            lat: 51.34,
            lon: 12.37,
            timezone: 'Europe/Berlin',
          },
        },
      }),
    )
  })
  await page.goto('/')
  await page.getByLabel(/Temperatur/).fill('21')
  await page.getByLabel(/Luftfeuchte/).fill('65')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
}

test('rooms: add a room in settings and switch to it on Now', async ({ page }) => {
  await setup(page)
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await expect(page.getByText('40 m³, Standard (Mindestwärmeschutz), Faktor 1,00')).toBeVisible()
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible()

  await page.getByRole('button', { name: 'Raum hinzufügen' }).click()
  await page.getByLabel('Name').fill('Bad')
  await page.getByLabel('Grundfläche (m²)').fill('6')
  await page.getByLabel('Kälteste Wand').selectOption('measured')
  await page.getByLabel(/Gemessene Oberflächentemperatur/).fill('12,5')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('15 m³, Selbst gemessen, Faktor 1,00')).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Jetzt' }).click()
  await page.getByLabel('Raum').selectOption({ label: 'Bad' })
  await expect(page.getByRole('heading', { name: 'Jetzt lüften' })).toHaveCount(0)
  await page.getByLabel(/Temperatur/).fill('22')
  await page.getByLabel(/Luftfeuchte/).fill('75')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  await expect(page.getByText(/Die Oberfläche hat etwa 12,5 °C/)).toBeVisible()
})

test('timer: countdown, completion notice, airing logged, calibration learned', async ({
  page,
}) => {
  await setup(page)
  await page.getByRole('button', { name: 'Lüften starten (5 Min.)' }).click()
  await expect(page.getByRole('heading', { name: /Lüften: Wohnung/ })).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText('5:00')

  await page.clock.fastForward(5 * MIN + 2000)
  await expect(page.getByRole('heading', { name: 'Zeit um' })).toBeVisible()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Schließ jetzt die Fenster' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Fenster geschlossen' }).click()
  await expect(page.getByRole('heading', { name: 'Jetzt lüften' })).toBeVisible()
  await expect(page.getByText(/Miss nach dem Lüften noch einmal/)).toBeVisible()

  await page.clock.fastForward(10 * MIN)
  await page.getByLabel(/Luftfeuchte/).fill('55')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  await expect(page.getByText(/Miss nach dem Lüften noch einmal/)).toHaveCount(0)

  await page.getByRole('navigation').getByRole('link', { name: 'Protokoll' }).click()
  await expect(page.getByText(/5 von 5 Minuten gelüftet, etwa 0,\d\d Liter Wasser/)).toBeVisible()
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  // observed 0.073 l vs expected 0.228 l: f = 0.5 + 0.5 * 0.073 / 0.228 = 0.66
  await expect(page.getByText(/40 m³, Standard \(Mindestwärmeschutz\), Faktor 0,66/)).toBeVisible()
})

test('reminder appears during the best hour once enabled', async ({ page }) => {
  await setup(page)
  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByLabel('An gute Zeiten zum Lüften erinnern').check()
  await page.clock.fastForward(61_000)
  await expect(page.getByRole('alert').filter({ hasText: 'Gute Zeit zum Lüften' })).toBeVisible()
  await page.getByRole('button', { name: 'Ausblenden' }).click()
  await page.clock.fastForward(5 * MIN)
  await expect(page.getByText('Gute Zeit zum Lüften')).toHaveCount(0)
})

test('import replaces data after confirmation', async ({ page }) => {
  await setup(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Protokoll' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sicherung (JSON)' }).click(),
  ])
  const backup = JSON.parse(
    await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()),
  )
  backup.rooms.data[0].name = 'Importiert'

  await page.getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByLabel('Sicherung einspielen (JSON)').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByRole('alertdialog')).toContainText('1 Räume und 1 Einträge')
  await page.getByRole('button', { name: 'Daten ersetzen' }).click()
  await expect(page.getByText('Sicherung eingespielt.')).toBeVisible()
  await expect(page.getByText('Importiert')).toBeVisible()

  await page.getByLabel('Sicherung einspielen (JSON)').setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":"other"}'),
  })
  await expect(
    page.getByRole('alert').filter({ hasText: 'Die Datei ist keine Taupunkt-Sicherung.' }),
  ).toBeVisible()
})
