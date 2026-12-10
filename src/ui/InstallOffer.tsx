import { install, installPrompt } from './install'
import { settings, t, updateSettings } from './state'

/** Offered once on the Now screen; "Not now" hides it for good, Settings keeps the button. */
export function InstallOffer() {
  if (!installPrompt.value || settings.value.installDismissed) return null
  return (
    <aside class="border-line space-y-3 rounded-md border p-4" aria-labelledby="install-title">
      <h2 id="install-title" class="font-semibold">
        {t('install.title')}
      </h2>
      <p class="text-mute">{t('install.body')}</p>
      <div class="flex gap-2">
        <button type="button" class="button" onClick={() => void install()}>
          {t('install.action')}
        </button>
        <button
          type="button"
          class="button-quiet"
          onClick={() => updateSettings({ installDismissed: true })}
        >
          {t('install.later')}
        </button>
      </div>
    </aside>
  )
}
