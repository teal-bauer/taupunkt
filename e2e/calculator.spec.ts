import { expect, test } from '@playwright/test'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

test('calculator gives dew point, mould limit and surface warnings', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Rechner' }).click()
  await expect(page).toHaveURL(/#calculator$/)

  const results = page.getByRole('definition')
  await expect(results.nth(0)).toHaveText('9,3 °C')
  await expect(results.nth(1)).toHaveText('12,6 °C')
  await expect(results.nth(2)).toHaveText('8,6 g/m³')

  await page.getByLabel(/Oberflächentemperatur/).fill('12')
  await expect(
    page.getByText('An dieser Oberfläche hat die Luft 83 % relative Feuchte.'),
  ).toBeVisible()
  await expect(page.getByText(/kann Schimmel wachsen/)).toBeVisible()

  await page.getByLabel(/Oberflächentemperatur/).fill('9')
  await expect(page.getByText(/Dort schlägt sich Wasser nieder/)).toBeVisible()

  await page.getByLabel(/Relative Luftfeuchte/).fill('120')
  await expect(page.getByRole('alert')).toContainText('Luftfeuchte von 1 bis 100 %')

  await page.goBack()
  await expect(page.getByRole('heading', { name: /Für welchen Ort/ })).toBeVisible()
})
