import { useEffect, useState } from 'preact/hooks'
import { Calculator } from './ui/Calculator'
import { Log } from './ui/Log'
import { Nav } from './ui/Nav'
import { Now } from './ui/Now'
import { PlaceSearch } from './ui/PlaceSearch'
import { PlanScreen } from './ui/PlanScreen'
import { screen } from './ui/router'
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
      </header>
      <main class="space-y-8">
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
        ) : screen.value === 'calculator' ? (
          <Calculator />
        ) : (
          <Now />
        )}
      </main>
      <Nav />
    </div>
  )
}
