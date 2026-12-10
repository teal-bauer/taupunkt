import { useEffect, useRef, useState } from 'preact/hooks'
import { Calculator } from './ui/Calculator'
import { InstallOffer } from './ui/InstallOffer'
import { Log } from './ui/Log'
import { Nav } from './ui/Nav'
import { Now } from './ui/Now'
import { PlaceSearch } from './ui/PlaceSearch'
import { PlanScreen } from './ui/PlanScreen'
import { notice, startBackgroundChecks } from './ui/background'
import { screen } from './ui/router'
import { Settings } from './ui/Settings'
import { locale, refreshForecast, settings, storageProblem, t } from './ui/state'

const REFRESH_EVERY = 5 * 60_000

function useTheme() {
  const theme = settings.value.theme
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle(
        'dark',
        theme === 'dark' || (theme === 'system' && media.matches),
      )
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
}

export function App() {
  const [changingPlace, setChangingPlace] = useState(false)
  const { place, provider } = settings.value
  useTheme()

  useEffect(() => {
    document.documentElement.lang = locale.value
    document.title = t('app.name')
  }, [locale.value])

  useEffect(() => startBackgroundChecks(), [])

  // After navigating, move focus to the new screen's first heading so keyboard and screen reader
  // users land on the content instead of staying in the navigation bar.
  const main = useRef<HTMLElement>(null)
  const firstScreen = useRef(true)
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false
      return
    }
    const heading = main.current?.querySelector('h2')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
    window.scrollTo(0, 0)
  }, [screen.value])

  useEffect(() => {
    void refreshForecast()
    const timer = setInterval(() => void refreshForecast(), REFRESH_EVERY)
    const onVisible = () => document.visibilityState === 'visible' && void refreshForecast()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [place?.lat, place?.lon, provider])

  return (
    <div class="mx-auto max-w-xl px-4 pt-4 pb-24 print:max-w-none print:p-0">
      <header class="mb-6 flex items-baseline justify-between gap-4 print:hidden">
        <h1 class="text-xl font-bold tracking-tight">{t('app.name')}</h1>
        <div class="flex min-w-0 items-baseline gap-4">
          {place && !changingPlace && (
            <button
              type="button"
              class="text-mute decoration-line hover:text-ink truncate text-right underline underline-offset-4"
              onClick={() => setChangingPlace(true)}
              aria-label={`${t('place.change')}: ${place.name}`}
            >
              {place.name}
            </button>
          )}
          <a
            href="#settings"
            class="text-mute hover:text-ink self-center"
            aria-label={t('nav.settings')}
            aria-current={screen.value === 'settings' ? 'page' : undefined}
          >
            <GearIcon />
          </a>
        </div>
      </header>
      <div
        class={
          notice.value
            ? 'border-open bg-pane sticky top-2 z-10 mb-6 flex items-start gap-3 rounded-md border-2 px-3 py-2 print:hidden'
            : undefined
        }
      >
        <p class="flex-1" role="alert">
          {notice.value && t(notice.value.key, notice.value.vars)}
        </p>
        {notice.value && (
          <button type="button" class="button-quiet" onClick={() => (notice.value = null)}>
            {t('notice.dismiss')}
          </button>
        )}
      </div>
      <main ref={main} class="space-y-8">
        {storageProblem.value && (
          <p class="border-warn text-warn rounded-md border px-3 py-2" role="alert">
            {t(storageProblem.value === 'full' ? 'storage.full' : 'storage.invalid')}
          </p>
        )}
        {changingPlace ? (
          <section class="space-y-3">
            <h2 class="text-lg font-semibold">{t('place.change')}</h2>
            <PlaceSearch onDone={() => setChangingPlace(false)} />
          </section>
        ) : screen.value === 'plan' ? (
          <PlanScreen />
        ) : screen.value === 'log' ? (
          <Log />
        ) : screen.value === 'settings' ? (
          <section class="space-y-8">
            <h2 class="text-2xl font-bold tracking-tight">{t('settings.title')}</h2>
            <Settings />
          </section>
        ) : screen.value === 'calculator' ? (
          <Calculator />
        ) : (
          <>
            <Now />
            <InstallOffer />
          </>
        )}
      </main>
      <Nav />
    </div>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
      <g fill="currentColor">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <rect
            key={angle}
            x="10.25"
            y="1.75"
            width="3.5"
            height="5"
            rx="0.8"
            transform={`rotate(${angle} 12 12)`}
          />
        ))}
      </g>
      <circle cx="12" cy="12" r="6.6" fill="currentColor" />
      <circle cx="12" cy="12" r="2.6" class="fill-fog" />
    </svg>
  )
}
