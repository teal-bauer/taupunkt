import { signal } from '@preact/signals'
import { buildPlan } from '../domain/plan'
import { afterReminder, dueReminder } from '../domain/reminder'
import type { MessageKey, Vars } from '../i18n'
import { activeRoom, forecast, session, settings, t, updateSession } from './state'

/** In-app message shown in a banner until dismissed. */
export const notice = signal<{ key: MessageKey; vars?: Vars } | null>(null)

/** System notification when enabled and permitted; via the service worker where one exists. */
async function systemNotify(title: string, body: string) {
  if (settings.value.notifications !== 'inApp') return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const registration = await navigator.serviceWorker?.getRegistration()
  if (registration) await registration.showNotification(title, { body, tag: 'taupunkt' })
  else new Notification(title, { body, tag: 'taupunkt' })
}

function show(key: MessageKey, vars?: Vars) {
  notice.value = { key, vars }
  void systemNotify(t('app.name'), t(key, vars))
}

export function checkTimer(now = Date.now()) {
  const timer = session.value.timer
  if (!timer || timer.notified || now < timer.startedAt + timer.plannedMinutes * 60_000) return
  updateSession({ timer: { ...timer, notified: true } })
  show('timer.done')
}

/** Place-local calendar day as YYYY-MM-DD. */
const localDay = (time: number, timeZone?: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(time)

export function checkReminder(now = Date.now()) {
  const room = activeRoom.value
  const indoor = room?.lastMeasurement?.indoor
  const hours = forecast.value?.snapshot?.hours
  if (!settings.value.reminders || session.value.timer || !room || !indoor || !hours) return
  const plan = buildPlan({
    now,
    indoor,
    wall: { wallClass: room.wallClass, measuredSurfaceT: room.measuredSurfaceT ?? undefined },
    forecast: hours,
  })
  const today = localDay(now, settings.value.place?.timezone)
  const due = dueReminder(plan, now, today, session.value.reminders)
  if (!due) return
  updateSession({ reminders: afterReminder(session.value.reminders, today, due.time) })
  show('reminder.body', { n: due.minutes })
}

export function startBackgroundChecks() {
  const timer = setInterval(() => checkTimer(), 1000)
  const reminder = setInterval(() => checkReminder(), 60_000)
  checkReminder()
  return () => {
    clearInterval(timer)
    clearInterval(reminder)
  }
}
