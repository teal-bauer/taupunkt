import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Calculator } from './ui/Calculator'
import { DesignPicker } from './ui/DesignPicker'
import { InstallOffer } from './ui/InstallOffer'
import { Log } from './ui/Log'
import { Nav } from './ui/Nav'
import { Now } from './ui/Now'
import { PlaceSearch } from './ui/PlaceSearch'
import { PlanScreen } from './ui/PlanScreen'
import { notice, startBackgroundChecks } from './ui/background'
import { screen } from './ui/router'
import { Settings } from './ui/Settings'
import { GearIcon } from './ui/WindowIcon'
import { locale, refreshForecast, settings, storageProblem, t } from './ui/state'

const REFRESH_EVERY = 5 * 60_000

function useTheme() {
  const { theme, design } = settings.value
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.design = design ?? 'paper'
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
      const color = getComputedStyle(root).getPropertyValue('--color-paper').trim()
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        meta.content = color
      })
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, design])
}

export function App() {
  const [changingPlace, setChangingPlace] = useState(false)
  const { place, provider, design } = settings.value
  const firstUse = screen.value === 'now' && design === null && !place && !storageProblem.value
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
  }, [screen.value, firstUse])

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

  if (firstUse) {
    return (
      <main class="welcome mx-auto max-w-xl px-5" ref={main}>
        <h1 class="text-title font-semibold tracking-wider">{t('app.name')}</h1>
        <h2 class="screen-title">{t('design.choose')}</h2>
        <p class="text-mute">{t('design.hint')}</p>
        <DesignPicker onboarding />
      </main>
    )
  }

  return (
    <div class="app-shell mx-auto max-w-xl px-4 pt-3 pb-28 print:max-w-none print:p-0">
      <header class="border-ink mb-5 flex items-center justify-between gap-4 border-b-[1.5px] pb-2 print:hidden">
        <h1 class="text-title font-semibold tracking-[0.08em] [font-variant-caps:all-small-caps]">
          {t('app.name')}
        </h1>
        <div class="flex min-w-0 items-center gap-1">
          {place && !changingPlace && (
            <button
              type="button"
              class="text-mute hover:text-ink decoration-rule min-h-11 truncate px-2 text-right underline decoration-dotted underline-offset-4"
              onClick={() => setChangingPlace(true)}
              aria-label={`${t('place.change')}: ${place.name}`}
            >
              {place.name}
            </button>
          )}
          <a
            href="#settings"
            class="text-mute hover:text-ink aria-[current=page]:text-accent -mr-2 grid size-11 place-items-center"
            aria-label={t('nav.settings')}
            aria-current={screen.value === 'settings' ? 'page' : undefined}
          >
            <GearIcon class="size-6" />
          </a>
        </div>
      </header>
      <div
        class={
          notice.value
            ? 'note tone-open sticky top-2 z-10 mb-5 flex items-center gap-3 print:hidden'
            : undefined
        }
      >
        <p class="flex-1" role="alert">
          {notice.value && t(notice.value.key, notice.value.vars)}
        </p>
        {notice.value && (
          <button
            type="button"
            class="button-quiet button-small"
            onClick={() => (notice.value = null)}
          >
            {t('notice.dismiss')}
          </button>
        )}
      </div>
      <main ref={main} class="space-y-7">
        {storageProblem.value && (
          <p class="note tone-warn" role="alert">
            {t(storageProblem.value === 'full' ? 'storage.full' : 'storage.invalid')}
          </p>
        )}
        {changingPlace ? (
          <section class="space-y-4">
            <h2 class="screen-title">{t('place.change')}</h2>
            <PlaceSearch onDone={() => setChangingPlace(false)} />
          </section>
        ) : screen.value === 'plan' ? (
          <PlanScreen />
        ) : screen.value === 'log' ? (
          <Log />
        ) : screen.value === 'settings' ? (
          <section class="space-y-7">
            <h2 class="screen-title">{t('settings.title')}</h2>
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
