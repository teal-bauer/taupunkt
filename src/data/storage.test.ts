import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod/mini'
import type { LogEntry } from './model'
import {
  createRepositories,
  KEYS,
  LOG_CAP,
  Repository,
  StorageFullError,
  watchKey,
  writeLog,
} from './storage'
import { memoryStore } from './testing'

const measurement = (time: number): LogEntry => ({
  kind: 'measurement',
  id: `m${time}`,
  time,
  roomId: 'r1',
  indoor: { t: 20, rh: 55 },
})

describe('Repository', () => {
  it('returns defaults when nothing is stored', () => {
    const repos = createRepositories(memoryStore())
    expect(repos.settings.read()).toEqual({
      invalid: false,
      value: {
        locale: 'system',
        design: null,
        theme: 'system',
        temperatureUnit: 'C',
        place: null,
        provider: 'openMeteo',
        notifications: 'off',
        reminders: false,
        humidThreshold: 60,
        activeRoomId: null,
        installDismissed: false,
      },
    })
    expect(repos.rooms.read().value).toEqual([])
    expect(repos.forecast.read().value).toBeNull()
    expect(repos.session.read().value).toEqual({
      timer: null,
      calibration: null,
      reminders: { day: '', count: 0, lastSlot: 0 },
    })
  })

  it('round-trips a value in a versioned envelope', () => {
    const store = memoryStore()
    const { rooms } = createRepositories(store)
    const room = {
      id: 'r1',
      name: 'Bad',
      area: 6,
      height: 2.5,
      wallClass: 'oldBuilding' as const,
      measuredSurfaceT: null,
      calibration: 0.9,
      lastMeasurement: null,
    }
    rooms.write([room])
    expect(JSON.parse(store.map.get(KEYS.rooms) ?? '')).toEqual({ schemaVersion: 1, data: [room] })
    expect(rooms.read()).toEqual({ value: [room], invalid: false })
  })

  it('fills defaults for fields missing from stored data', () => {
    const store = memoryStore()
    store.setItem(KEYS.settings, JSON.stringify({ schemaVersion: 1, data: { theme: 'dark' } }))
    const { value } = createRepositories(store).settings.read()
    expect(value.theme).toBe('dark')
    expect(value.design).toBe('paper')
    expect(value.provider).toBe('openMeteo')
  })

  it.each([
    ['broken JSON', '{'],
    ['no envelope', JSON.stringify({ theme: 'dark' })],
    ['newer schema version', JSON.stringify({ schemaVersion: 2, data: {} })],
    ['schema violation', JSON.stringify({ schemaVersion: 1, data: { theme: 'neon' } })],
  ])('falls back to defaults and reports %s', (_, raw) => {
    const store = memoryStore()
    store.setItem(KEYS.settings, raw)
    const result = createRepositories(store).settings.read()
    expect(result.invalid).toBe(true)
    expect(result.value.theme).toBe('system')
  })

  describe('migrations', () => {
    const schema = z.object({ fullName: z.string(), age: z.number() })
    const repo = (store = memoryStore()) =>
      new Repository(store, {
        key: 'k',
        version: 3,
        schema,
        defaults: () => ({ fullName: '', age: 0 }),
        migrations: {
          1: (d) => ({ ...(d as object), age: 0 }),
          2: (d) => {
            const { name, ...rest } = d as { name: string }
            return { ...rest, fullName: name }
          },
        },
      })

    it('runs every step from the stored version to the current one', () => {
      expect(repo().decode({ schemaVersion: 1, data: { name: 'A' } })).toEqual({
        fullName: 'A',
        age: 0,
      })
      expect(repo().decode({ schemaVersion: 2, data: { name: 'B', age: 4 } })).toEqual({
        fullName: 'B',
        age: 4,
      })
    })

    it('rejects data when a migration step is missing', () => {
      const r = new Repository(memoryStore(), { ...repo().options, migrations: { 2: (d) => d } })
      expect(r.decode({ schemaVersion: 1, data: {} })).toBeUndefined()
    })
  })

  it('turns quota errors into StorageFullError and passes others on', () => {
    const { rooms } = createRepositories(memoryStore(10))
    expect(() => rooms.write([])).toThrow(StorageFullError)
    const failing = new Repository(
      {
        getItem: () => null,
        setItem: () => {
          throw new Error('boom')
        },
        removeItem: () => undefined,
      },
      createRepositories(memoryStore()).rooms.options,
    )
    expect(() => failing.write([])).toThrow('boom')
  })

  it('clears its key', () => {
    const store = memoryStore()
    const { rooms } = createRepositories(store)
    rooms.write([])
    rooms.clear()
    expect(store.map.has(KEYS.rooms)).toBe(false)
  })
})

describe('writeLog', () => {
  it('sorts by time and keeps the newest LOG_CAP entries', () => {
    const { log } = createRepositories(memoryStore())
    const entries = Array.from({ length: LOG_CAP + 2 }, (_, i) => measurement(LOG_CAP + 1 - i))
    const stored = writeLog(log, entries)
    expect(stored).toHaveLength(LOG_CAP)
    expect(stored[0]?.time).toBe(2)
    expect(log.read().value.at(-1)?.time).toBe(LOG_CAP + 1)
  })

  it('drops the oldest 10 % and retries once when storage is full', () => {
    const entries = Array.from({ length: 20 }, (_, i) => measurement(i))
    const size = (n: number) =>
      JSON.stringify({ schemaVersion: 1, data: entries.slice(20 - n) }).length
    const { log } = createRepositories(memoryStore(size(18)))
    const stored = writeLog(log, entries)
    expect(stored.map((e) => e.time)).toEqual(entries.slice(2).map((e) => e.time))
  })

  it('throws when the retry does not fit either', () => {
    const { log } = createRepositories(memoryStore(50))
    expect(() => writeLog(log, [measurement(1), measurement(2)])).toThrow(StorageFullError)
  })

  it('passes non-quota errors on', () => {
    const repo = createRepositories(memoryStore()).log
    vi.spyOn(repo, 'write').mockImplementation(() => {
      throw new Error('boom')
    })
    expect(() => writeLog(repo, [])).toThrow('boom')
  })
})

describe('watchKey', () => {
  const storageEvent = (key: string | null) => Object.assign(new Event('storage'), { key })

  it('reacts to changes of its key and to clear(), until unsubscribed', () => {
    const target = new EventTarget()
    const onChange = vi.fn()
    const stop = watchKey(target, KEYS.log, onChange)
    target.dispatchEvent(storageEvent(KEYS.log))
    target.dispatchEvent(storageEvent(KEYS.rooms))
    target.dispatchEvent(storageEvent(null))
    expect(onChange).toHaveBeenCalledTimes(2)
    stop()
    target.dispatchEvent(storageEvent(KEYS.log))
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})
