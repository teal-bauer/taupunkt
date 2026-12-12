import { z } from 'zod/mini'
import {
  forecastSnapshotSchema,
  logSchema,
  roomsSchema,
  settingsSchema,
  type ForecastSnapshot,
  type LogEntry,
  sessionSchema,
  type Room,
  type Session,
  type Settings,
} from './model'

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export class StorageFullError extends Error {
  constructor(key: string) {
    super(`storage full while writing ${key}`)
    this.name = 'StorageFullError'
  }
}

export interface Envelope {
  schemaVersion: number
  data: unknown
}

export interface RepositoryOptions<T> {
  key: string
  version: number
  schema: z.ZodMiniType<T>
  defaults: () => T
  /** `migrations[n]` converts data stored at schema version n to version n + 1. */
  migrations?: Record<number, (data: unknown) => unknown>
}

export interface ReadResult<T> {
  value: T
  /** Set when stored data existed but could not be used; `value` then holds the defaults. */
  invalid: boolean
}

const envelopeSchema = z.object({
  schemaVersion: z.int().check(z.gte(1)),
  data: z.unknown(),
})

export class Repository<T> {
  readonly store: KeyValueStore
  readonly options: RepositoryOptions<T>

  constructor(store: KeyValueStore, options: RepositoryOptions<T>) {
    this.store = store
    this.options = options
  }

  get key() {
    return this.options.key
  }

  read(): ReadResult<T> {
    const raw = this.store.getItem(this.key)
    if (raw === null) return { value: this.options.defaults(), invalid: false }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { value: this.options.defaults(), invalid: true }
    }
    const value = this.decode(parsed)
    return value === undefined
      ? { value: this.options.defaults(), invalid: true }
      : { value, invalid: false }
  }

  /** Migrates and validates an envelope; undefined when it cannot be used. */
  decode(envelope: unknown): T | undefined {
    const env = envelopeSchema.safeParse(envelope)
    if (!env.success || env.data.schemaVersion > this.options.version) return undefined
    let data = env.data.data
    for (let v = env.data.schemaVersion; v < this.options.version; v++) {
      const migrate = this.options.migrations?.[v]
      if (!migrate) return undefined
      data = migrate(data)
    }
    const result = this.options.schema.safeParse(data)
    return result.success ? result.data : undefined
  }

  encode(value: T): Envelope {
    return { schemaVersion: this.options.version, data: value }
  }

  write(value: T): void {
    try {
      this.store.setItem(this.key, JSON.stringify(this.encode(value)))
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        throw new StorageFullError(this.key)
      }
      throw e
    }
  }

  clear(): void {
    this.store.removeItem(this.key)
  }
}

export const KEYS = {
  settings: 'dp:v1:settings',
  rooms: 'dp:v1:rooms',
  log: 'dp:v1:log',
  forecast: 'dp:v1:cache:forecast',
  session: 'dp:v1:session',
} as const

export const LOG_CAP = 5000

export function createRepositories(store: KeyValueStore) {
  return {
    settings: new Repository<Settings>(store, {
      key: KEYS.settings,
      version: 1,
      schema: settingsSchema,
      defaults: () => settingsSchema.parse({ design: null }),
    }),
    rooms: new Repository<Room[]>(store, {
      key: KEYS.rooms,
      version: 1,
      schema: roomsSchema,
      defaults: () => [],
    }),
    log: new Repository<LogEntry[]>(store, {
      key: KEYS.log,
      version: 1,
      schema: logSchema,
      defaults: () => [],
    }),
    forecast: new Repository<ForecastSnapshot | null>(store, {
      key: KEYS.forecast,
      version: 1,
      schema: z.nullable(forecastSnapshotSchema),
      defaults: () => null,
    }),
    session: new Repository<Session>(store, {
      key: KEYS.session,
      version: 1,
      schema: sessionSchema,
      defaults: () => sessionSchema.parse({}),
    }),
  }
}

export type Repositories = ReturnType<typeof createRepositories>

/**
 * Writes the log sorted by time and capped at LOG_CAP entries. When storage is full, the oldest
 * 10 % are dropped and the write is retried once. Returns the entries actually stored.
 */
export function writeLog(repo: Repository<LogEntry[]>, entries: LogEntry[]): LogEntry[] {
  const sorted = [...entries].sort((a, b) => a.time - b.time).slice(-LOG_CAP)
  try {
    repo.write(sorted)
    return sorted
  } catch (e) {
    if (!(e instanceof StorageFullError)) throw e
    const trimmed = sorted.slice(Math.ceil(sorted.length * 0.1))
    repo.write(trimmed)
    return trimmed
  }
}

/** Calls `onChange` when another tab changes `key` (or clears storage). Returns an unsubscribe. */
export function watchKey(target: EventTarget, key: string, onChange: () => void): () => void {
  const handler = (e: Event) => {
    const changed = (e as StorageEvent).key
    if (changed === key || changed === null) onChange()
  }
  target.addEventListener('storage', handler)
  return () => target.removeEventListener('storage', handler)
}
