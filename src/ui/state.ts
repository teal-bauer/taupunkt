import { computed, signal } from '@preact/signals'
import { resolveLocale, translate, type MessageKey, type Vars } from '../i18n'
import type { LogEntry, Place, Room, Settings } from '../data/model'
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
}

export const settings = signal<Settings>(initial.settings.value)
export const rooms = signal<Room[]>(initial.rooms.value)
export const log = signal<LogEntry[]>(initial.log.value)
export const storageProblem = signal<'invalid' | 'full' | null>(
  Object.values(initial).some((r) => r.invalid) ? 'invalid' : null,
)

watchKey(window, KEYS.settings, () => (settings.value = repos.settings.read().value))
watchKey(window, KEYS.rooms, () => (rooms.value = repos.rooms.read().value))
watchKey(window, KEYS.log, () => (log.value = repos.log.read().value))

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

/** Stores an indoor reading on the active room (creating a first room if needed) and logs it. */
export function recordIndoor(indoor: { t: number; rh: number }) {
  const time = Date.now()
  const room: Room = activeRoom.value ?? {
    id: newId(),
    name: t('room.defaultName'),
    // 40 m³, the original's first-run room volume.
    area: 16,
    height: 2.5,
    wallClass: 'standard',
    measuredSurfaceT: null,
    calibration: 1,
    lastMeasurement: null,
  }
  const updated = { ...room, lastMeasurement: { time, indoor } }
  const others = rooms.value.filter((r) => r.id !== room.id)
  saveRooms([...others, updated])
  if (settings.value.activeRoomId !== room.id) updateSettings({ activeRoomId: room.id })
  addLogEntry({ kind: 'measurement', id: newId(), time, roomId: room.id, indoor })
  now.value = time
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
