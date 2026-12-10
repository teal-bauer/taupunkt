import type { LogEntry, Room } from './model'

const HEADER = [
  'time',
  'room',
  'type',
  'indoor_t_c',
  'indoor_rh',
  'outdoor_t_c',
  'outdoor_rh',
  'verdict',
  'planned_min',
  'actual_min',
  'liters',
]

/** RFC 4180 field: quoted when it contains a comma, quote or line break. */
export const csvField = (value: string | number | undefined) => {
  const s = value === undefined ? '' : String(value)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** The log as CSV, oldest first, with room names resolved. */
export function logToCsv(entries: readonly LogEntry[], rooms: readonly Room[]): string {
  const roomName = new Map(rooms.map((r) => [r.id, r.name]))
  const lines = [...entries]
    .sort((a, b) => a.time - b.time)
    .map((e) => {
      const airing = e.kind === 'airing' ? e : null
      return [
        new Date(e.time).toISOString(),
        roomName.get(e.roomId) ?? e.roomId,
        e.kind,
        e.indoor.t,
        e.indoor.rh,
        airing?.outdoor.t,
        airing?.outdoor.rh,
        airing?.verdict,
        airing?.plannedMinutes,
        airing?.actualMinutes,
        airing ? Math.round(airing.litres * 1000) / 1000 : undefined,
      ]
        .map(csvField)
        .join(',')
    })
  return [HEADER.join(','), ...lines].join('\r\n') + '\r\n'
}
