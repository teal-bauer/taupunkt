import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mockOpenMeteo, setUpLeipzig } from './weather'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' })

const SCREENS = ['now', 'plan', 'log', 'calculator', 'settings']

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  return violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.failureSummary}`).join(', ')}`,
  )
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no axe violations on any screen (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await mockOpenMeteo(page, (h) => ({ t: h < 12 ? 3 : 14, rh: 80, pop: h === 15 ? 70 : 0 }))
    await page.goto('/')
    await page.locator('.welcome').waitFor()
    expect(await axe(page), 'theme picker').toEqual([])
    await setUpLeipzig(page)
    await page.getByRole('button', { name: /Lüften starten/ }).click()
    for (const screen of SCREENS) {
      await page.goto(`/#${screen}`)
      await page.locator('main h2').first().waitFor()
      expect(await axe(page), screen).toEqual([])
    }
  })

  for (const design of ['Coast', 'Fern', 'Signal', 'Apricot']) {
    test(`${design} readouts and settings (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }))
      await page.goto('/')
      await setUpLeipzig(page, design)
      for (const screen of ['now', 'plan', 'settings']) {
        await page.goto(`/#${screen}`)
        await page.locator('main h2').first().waitFor()
        await page.evaluate(() => document.fonts.ready)
        expect(await axe(page), screen).toEqual([])
      }
    })
  }
}

test('keyboard: navigation moves focus to the screen heading, chart hours by arrow keys', async ({
  page,
}) => {
  await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }))
  await page.goto('/')
  await setUpLeipzig(page)

  await page.getByRole('navigation').getByRole('link', { name: 'Plan' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('main h2').first()).toBeFocused()

  const chart = page.getByRole('img', { name: /Feuchteunterschied/ })
  await chart.focus()
  await page.keyboard.press('Home')
  const readout = page.locator('figure [aria-live]')
  const first = await readout.textContent()
  await page.keyboard.press('ArrowRight')
  await expect(readout).not.toHaveText(first ?? '')
  await expect(readout).not.toContainText('Pfeiltasten')
})

test('timer completion is announced in an alert region', async ({ page }) => {
  await page.clock.install()
  await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }))
  await page.goto('/')
  await setUpLeipzig(page)
  // The alert region exists before the message so screen readers pick up the change.
  const live = page.getByRole('alert')
  await expect(live).toHaveCount(1)
  await expect(live).toBeEmpty()
  await page.getByRole('button', { name: /Lüften starten/ }).click()
  await page.clock.fastForward('06:00')
  await expect(live).toContainText('Schließ jetzt die Fenster')
})

test('reduced motion turns off the timer bar transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockOpenMeteo(page, () => ({ t: 3, rh: 80 }))
  await page.goto('/')
  await setUpLeipzig(page)
  await page.getByRole('button', { name: /Lüften starten/ }).click()
  const bar = page.locator('.bg-open.h-full')
  expect(await bar.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s')
})
