import { signal } from '@preact/signals'
import { registerSW } from 'virtual:pwa-register'

/** Chromium's install event; not in the DOM typings. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Set while the browser offers installation and the app is not installed. */
export const installPrompt = signal<InstallPromptEvent | null>(null)

export function setUpPwa() {
  if (import.meta.env.PROD) registerSW({ immediate: true })
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => (installPrompt.value = null))
}

export async function install() {
  const event = installPrompt.value
  if (!event) return
  await event.prompt()
  await event.userChoice
  installPrompt.value = null
}
