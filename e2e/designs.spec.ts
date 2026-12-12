import { expect, test } from '@playwright/test'

test.use({ locale: 'en-US', colorScheme: 'light', viewport: { width: 320, height: 640 } })

test('first choice survives reload before location setup; theme and color mode are independent', async ({
  page,
}) => {
  await page.goto('/#now')
  const root = page.locator('html')
  const picker = page.getByRole('group', { name: 'Theme' })
  await expect(page.getByRole('heading', { name: 'Choose your theme' })).toBeVisible()
  await expect(picker.locator('.design-tile')).toHaveCount(4)
  await picker.getByRole('button', { name: 'Signal' }).click()
  await page.reload()
  await expect(page.getByLabel('Search for a place')).toBeVisible()
  await expect(root).toHaveAttribute('data-design', 'signal')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(picker.getByRole('button', { pressed: true })).toHaveText('Signal')
  await page.getByLabel('Color mode').selectOption('dark')
  for (const [label, design] of [
    ['Apricot', 'apricot'],
    ['Fern', 'fern'],
    ['Coast', 'coast'],
    ['Paper and ink', 'paper'],
  ] as const) {
    await picker.getByRole('button', { name: label }).click()
    await expect(root).toHaveAttribute('data-design', design)
    await expect(root).toHaveClass(/dark/)
    await expect(picker.getByRole('button', { pressed: true })).toHaveText(label)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
  await page.reload()
  await expect(root).toHaveClass(/dark/)
  await expect(picker.getByRole('button', { pressed: true })).toHaveText('Paper and ink')
  await page.getByLabel('Color mode').selectOption('system')
  await expect(root).not.toHaveClass(/dark/)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveClass(/dark/)
})
