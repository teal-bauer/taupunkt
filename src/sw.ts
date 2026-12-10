/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope

// App shell only: the build injects the hashed asset list. Weather and place requests are not
// cached here; the app's own forecast cache and backoff handle them.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
void self.skipWaiting()
clientsClaim()

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(focusApp())
})

async function focusApp() {
  const url = new URL('./#now', self.registration.scope).href
  const [client] = await self.clients.matchAll({ type: 'window' })
  if (!client) return self.clients.openWindow(url)
  const focused = await client.focus()
  return focused.navigate(url)
}
