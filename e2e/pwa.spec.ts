import { expect, test } from '@playwright/test'
import { mockOpenMeteo, setUpLeipzig } from './weather'

test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'allow' })

test('precaches the app shell only and runs offline from the forecast cache', async ({
  page,
  context,
}) => {
  await mockOpenMeteo(context, () => ({ t: 3, rh: 80 }))
  await page.goto('/')
  await setUpLeipzig(page, 'Coast')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })

  const cached = await page.evaluate(async () => {
    const urls: string[] = []
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(request.url)
    }
    return urls
  })
  expect(cached.some((url) => url.includes('/index.html'))).toBe(true)
  expect(cached.filter((url) => /places\.json|open-meteo|brightsky/.test(url))).toEqual([])

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Jetzt lüften' })).toBeVisible()
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.goto('/#settings')
  await page.getByRole('button', { name: 'Apricot' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Apricot' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(
    await page.evaluate(async () => (await document.fonts.load('16px Ubuntu')).length),
  ).toBeGreaterThan(0)
})

test('install offer can be declined for good and stays available in settings', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Signal' }).click()
  const offer = () =>
    page.evaluate(() => {
      const event = new Event('beforeinstallprompt')
      Object.assign(event, {
        prompt: async () => {
          document.body.dataset.prompted = 'yes'
        },
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      })
      window.dispatchEvent(event)
    })

  await offer()
  await expect(page.getByRole('heading', { name: 'Als App installieren' })).toBeVisible()
  await page.getByRole('button', { name: 'Nicht jetzt' }).click()
  await expect(page.getByRole('heading', { name: 'Als App installieren' })).toHaveCount(0)

  await page.reload()
  await offer()
  await expect(page.getByRole('heading', { name: 'Als App installieren' })).toHaveCount(0)

  await page.goto('/#settings')
  await page.getByRole('button', { name: 'Installieren' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-prompted', 'yes')
  await expect(page.getByRole('button', { name: 'Installieren' })).toHaveCount(0)
})
