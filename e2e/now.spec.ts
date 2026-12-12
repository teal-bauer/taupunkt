import { expect, test } from '@playwright/test'
import { mockOpenMeteo } from './weather'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

test('first run: choose a place, enter indoor air, read the verdict', async ({ page }) => {
  await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }))
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Wähle dein Design' })).toBeVisible()
  await page.getByRole('button', { name: 'Fern' }).press('Enter')
  await expect(page.getByRole('heading', { name: /Für welchen Ort/ })).toBeFocused()
  await page.getByLabel('Ort suchen').fill('Leipzig')
  await page.getByRole('button', { name: /^Leipzig/ }).click()

  await page.getByLabel(/Temperatur/).fill('21')
  await page.getByLabel(/Luftfeuchte/).fill('65')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()

  await expect(page.getByRole('heading', { name: 'Jetzt lüften' })).toBeVisible()
  await expect(page.getByText('5 Minuten', { exact: true })).toBeVisible()
  await expect(page.getByRole('table')).toContainText('Taupunkt')
  await expect(page.getByRole('heading', { name: 'Kälteste Wand' })).toBeVisible()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-design', 'fern')
  await expect(page.getByRole('heading', { name: 'Jetzt lüften' })).toBeVisible()
})

test('keeps the windows closed when the outdoor air is wetter, with rain note', async ({
  page,
}) => {
  await mockOpenMeteo(page, () => ({ t: 24, rh: 90, pop: 70 }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Apricot' }).click()
  await page.getByLabel('Ort suchen').fill('Wien')
  await page.getByRole('button', { name: /^Vienna/ }).click()
  await page.getByLabel(/Temperatur/).fill('22')
  await page.getByLabel(/Luftfeuchte/).fill('70')
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  await expect(page.getByRole('heading', { name: 'Nicht lüften' })).toBeVisible()
  await expect(page.getByText(/Luftentfeuchter/)).toBeVisible()
  await expect(page.getByText(/Regen ist wahrscheinlich \(70 %\)/)).toBeVisible()
})
