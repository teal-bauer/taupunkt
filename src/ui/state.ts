import { computed, signal } from '@preact/signals'
import { resolveLocale, translate, type MessageKey, type Vars } from '../i18n'
import { completeAiring } from '../domain/airing'
import type { Air } from '../domain/psychro'
import type { Verdict } from '../domain/verdict'
import { observedLitres, updateCalibration } from '../domain/water'
import type { LogEntry, Place, Room, Session, Settings } from '../data/model'
import { createRepositories, KEYS, StorageFullError, watchKey, writeLog } from '../data/storage'
import { brightSky } from '../data/weather/brightSky'
import { openMeteo } from '../data/weather/openMeteo'
import { WeatherService, type ForecastResult } from '../data/weather/service'

export const repos = createRepositories(window.localStorage)
const fetchFn = (url: string) => fetch(url)
const weather = new WeatherService(repos.forecast, {
  openMeteo: openMeteo(fetchFn),
  brightSky: brightSky(fetchFn),
})

const initial = {
  settings: repos.settings.read(),
  rooms: repos.rooms.read(),
  log: repos.log.read(),
  session: repos.session.read(),
}

export const settings = signal<Settings>(initial.settings.value)
export const rooms = signal<Room[]>(initial.rooms.value)
export const log = signal<LogEntry[]>(initial.log.value)
export const session = signal<Session>(initial.session.value)
export const storageProblem = signal<'invalid' | 'full' | null>(
  Object.values(initial).some((r) => r.invalid) ? 'invalid' : null,
)

watchKey(window, KEYS.settings, () => (settings.value = repos.settings.read().value))
watchKey(window, KEYS.rooms, () => (rooms.value = repos.rooms.read().value))
watchKey(window, KEYS.log, () => (log.value = repos.log.read().value))
watchKey(window, KEYS.session, () => (session.value = repos.session.read().value))

/** Re-reads everything from storage, e.g. after an import. */
export function reloadAll() {
  settings.value = repos.settings.read().value
  rooms.value = repos.rooms.read().value
  log.value = repos.log.read().value
}

/** Current time, ticking every 30 s so time-dependent views stay current. */
export const now = signal(Date.now())
setInterval(() => (now.value = Date.now()), 30_000)

export const locale = computed(() => resolveLocale(settings.value.locale, navigator.languages))
export const t = (key: MessageKey, vars?: Vars) => translate(locale.value, key, vars)

export const activeRoom = computed<Room | null>(
  () => rooms.value.find((r) => r.id === settings.value.activeRoomId) ?? rooms.value[0] ?? null,
)

function guarded(write: () => void) {
  try {
    write()
  } catch (e) {
    if (!(e instanceof StorageFullError)) throw e
    storageProblem.value = 'full'
  }
}

export function updateSettings(patch: Partial<Settings>) {
  const next = { ...settings.value, ...patch }
  settings.value = next
  guarded(() => repos.settings.write(next))
}

export function saveRooms(next: Room[]) {
  rooms.value = next
  guarded(() => repos.rooms.write(next))
}

export function addLogEntry(entry: LogEntry) {
  guarded(() => (log.value = writeLog(repos.log, [...log.value, entry])))
}

export const newId = () => crypto.randomUUID()

export function updateSession(patch: Partial<Session>) {
  const next = { ...session.value, ...patch }
  session.value = next
  guarded(() => repos.session.write(next))
}

/** A new room with the first-run defaults (40 m³, standard wall). */
export const newRoom = (name: string): Room => ({
  id: newId(),
  name,
  area: 16,
  height: 2.5,
  wallClass: 'standard',
  measuredSurfaceT: null,
  calibration: 1,
  lastMeasurement: null,
})

export const volume = (room: Room) => room.area * room.height

/** Adds or replaces a room, keeping the order. */
export function upsertRoom(room: Room) {
  const exists = rooms.value.some((r) => r.id === room.id)
  saveRooms(exists ? rooms.value.map((r) => (r.id === room.id ? room : r)) : [...rooms.value, room])
}

export function deleteRoom(id: string) {
  saveRooms(rooms.value.filter((r) => r.id !== id))
  if (settings.value.activeRoomId === id)
    updateSettings({ activeRoomId: rooms.value[0]?.id ?? null })
}

export const CALIBRATION_WINDOW = 2 * 3_600_000

/**
 * Stores an indoor reading on the active room (creating a first room if needed) and logs it. The
 * first reading of a room within 2 h after an airing also calibrates the room's water estimate.
 */
export function recordIndoor(indoor: Air) {
  const time = Date.now()
  const room = activeRoom.value ?? newRoom(t('room.defaultName'))
  let calibration = room.calibration
  const pending = session.value.calibration
  if (pending?.roomId === room.id) {
    if (time - pending.endedAt <= CALIBRATION_WINDOW) {
      const observed = observedLitres(pending.indoor, indoor, volume(room))
      calibration = updateCalibration(calibration, observed, pending.expected)
    }
    updateSession({ calibration: null })
  }
  upsertRoom({ ...room, calibration, lastMeasurement: { time, indoor } })
  if (settings.value.activeRoomId !== room.id) updateSettings({ activeRoomId: room.id })
  addLogEntry({ kind: 'measurement', id: newId(), time, roomId: room.id, indoor })
  now.value = time
}

export function startTimer(start: {
  indoor: Air
  outdoor: Air
  verdict: Verdict
  minutes: number
}) {
  const room = activeRoom.value
  if (!room) return
  updateSession({
    timer: {
      roomId: room.id,
      startedAt: Date.now(),
      plannedMinutes: start.minutes,
      indoor: start.indoor,
      outdoor: start.outdoor,
      verdict: start.verdict,
      notified: false,
    },
  })
}

export function cancelTimer() {
  updateSession({ timer: null })
}

/** Ends the running airing, logs it and leaves a pending calibration for the room. */
export function finishTimer() {
  const timer = session.value.timer
  const room = rooms.value.find((r) => r.id === timer?.roomId)
  if (!timer || !room) return cancelTimer()
  const endedAt = Date.now()
  const result = completeAiring({
    indoor: timer.indoor,
    outdoor: timer.outdoor,
    plannedMinutes: timer.plannedMinutes,
    elapsedMs: endedAt - timer.startedAt,
    volume: volume(room),
    calibration: room.calibration,
  })
  addLogEntry({
    kind: 'airing',
    id: newId(),
    time: timer.startedAt,
    roomId: room.id,
    indoor: timer.indoor,
    outdoor: timer.outdoor,
    verdict: timer.verdict,
    plannedMinutes: timer.plannedMinutes,
    actualMinutes: result.actualMinutes,
    litres: result.litres,
  })
  updateSession({
    timer: null,
    calibration: { roomId: room.id, endedAt, indoor: timer.indoor, expected: result.expected },
  })
  now.value = endedAt
}

export const forecast = signal<ForecastResult | null>(null)
export const forecastLoading = signal(false)

export async function refreshForecast() {
  const place = settings.value.place
  if (!place) return
  const provider = settings.value.provider
  forecast.value ??= {
    snapshot: weather.cached(place, provider),
    fresh: false,
    error: null,
    retryAt: null,
  }
  forecastLoading.value = true
  try {
    forecast.value = await weather.get(place, provider, Date.now())
  } finally {
    forecastLoading.value = false
  }
}

export function choosePlace(place: Place) {
  forecast.value = null
  updateSettings({ place })
  void refreshForecast()
}
