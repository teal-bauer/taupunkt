import { z } from 'zod/mini'

const finite = () => z.number().check(z.refine(Number.isFinite))

export const airSchema = z.object({ t: finite(), rh: finite() })

export const wallClassSchema = z.enum([
  'uninsulatedCorner',
  'oldBuilding',
  'standard',
  'insulated',
  'measured',
])

export const placeSchema = z.object({
  name: z.string(),
  country: z.string(),
  lat: finite().check(z.gte(-90), z.lte(90)),
  lon: finite().check(z.gte(-180), z.lte(180)),
  /** IANA time zone, when known. */
  timezone: z.optional(z.string()),
})
export type Place = z.infer<typeof placeSchema>

export const DESIGNS = ['coast', 'fern', 'signal', 'apricot'] as const
export type Design = (typeof DESIGNS)[number] | 'paper'

export const settingsSchema = z.object({
  // Older backups and installations keep Paper and ink. Only fresh installs start undecided.
  design: z._default(z.nullable(z.enum([...DESIGNS, 'paper'])), 'paper'),
  locale: z._default(z.enum(['system', 'de', 'en']), 'system'),
  theme: z._default(z.enum(['system', 'light', 'dark']), 'system'),
  temperatureUnit: z._default(z.enum(['C', 'F']), 'C'),
  place: z._default(z.nullable(placeSchema), null),
  provider: z._default(z.enum(['openMeteo', 'brightSky']), 'openMeteo'),
  notifications: z._default(z.enum(['off', 'inApp']), 'off'),
  reminders: z._default(z.boolean(), false),
  /** Indoor RH above which hours count as humid in the weekly summary. */
  humidThreshold: z._default(finite().check(z.gte(1), z.lte(100)), 60),
  activeRoomId: z._default(z.nullable(z.string()), null),
  /** The install offer on the Now screen was declined; Settings still offers it. */
  installDismissed: z._default(z.boolean(), false),
})
export type Settings = z.infer<typeof settingsSchema>

export const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Floor area in m². */
  area: finite().check(z.gt(0)),
  /** Ceiling height in m. */
  height: finite().check(z.gt(0)),
  wallClass: z._default(wallClassSchema, 'standard'),
  measuredSurfaceT: z._default(z.nullable(finite()), null),
  calibration: z._default(finite().check(z.gte(0.2), z.lte(1.2)), 1),
  lastMeasurement: z._default(z.nullable(z.object({ time: finite(), indoor: airSchema })), null),
})
export type Room = z.infer<typeof roomSchema>
export const roomsSchema = z.array(roomSchema)

const entryBase = {
  id: z.string(),
  /** Epoch milliseconds. */
  time: finite(),
  roomId: z.string(),
  indoor: airSchema,
}

export const logEntrySchema = z.discriminatedUnion('kind', [
  z.object({ ...entryBase, kind: z.literal('measurement') }),
  z.object({
    ...entryBase,
    kind: z.literal('airing'),
    outdoor: airSchema,
    verdict: z.enum(['open', 'short', 'keepShut']),
    plannedMinutes: finite().check(z.gte(0)),
    actualMinutes: finite().check(z.gte(0)),
    litres: finite(),
  }),
])
export type LogEntry = z.infer<typeof logEntrySchema>
export const logSchema = z.array(logEntrySchema)

export const forecastHourSchema = z.object({
  time: finite(),
  localHour: z.int().check(z.gte(0), z.lte(23)),
  outdoor: airSchema,
  precipitationProbability: z.optional(finite()),
})

export const forecastSnapshotSchema = z.object({
  /** Rounded coordinates the forecast was requested for, e.g. "52.52,13.41". */
  placeKey: z.string(),
  provider: z.enum(['openMeteo', 'brightSky']),
  fetchedAt: finite(),
  expiresAt: finite(),
  hours: z.array(forecastHourSchema),
})
export type ForecastSnapshot = z.infer<typeof forecastSnapshotSchema>

export const sessionSchema = z.object({
  timer: z._default(
    z.nullable(
      z.object({
        roomId: z.string(),
        startedAt: finite(),
        plannedMinutes: finite().check(z.gt(0)),
        indoor: airSchema,
        outdoor: airSchema,
        verdict: z.enum(['open', 'short', 'keepShut']),
        notified: z.boolean(),
      }),
    ),
    null,
  ),
  calibration: z._default(
    z.nullable(
      z.object({ roomId: z.string(), endedAt: finite(), indoor: airSchema, expected: finite() }),
    ),
    null,
  ),
  reminders: z._default(z.object({ day: z.string(), count: z.int(), lastSlot: finite() }), () => ({
    day: '',
    count: 0,
    lastSlot: 0,
  })),
})
export type Session = z.infer<typeof sessionSchema>
export type Timer = NonNullable<Session['timer']>
