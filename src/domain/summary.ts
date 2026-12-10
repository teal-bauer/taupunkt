const HOUR = 3_600_000
export const SUMMARY_DAYS = 7
/** Longest stretch a single humid reading counts for. */
export const HUMID_SPAN_CAP = 12 * HOUR

/** The parts of a log entry the summary needs. */
export interface SummaryEntry {
  time: number
  roomId: string
  kind: 'measurement' | 'airing'
  indoor: { rh: number }
  litres?: number
}

export interface Summary {
  litres: number
  airings: number
  /** Whole hours with indoor RH above the threshold, time-weighted per room. */
  humidHours: number
}

/**
 * Summary of the entries in [now - 7 d, now]. Each reading with RH above the threshold counts
 * until the next reading of the same room (or `now`), at most 12 h.
 */
export function weeklySummary(
  entries: readonly SummaryEntry[],
  now: number,
  threshold: number,
): Summary {
  const recent = entries.filter((e) => e.time >= now - SUMMARY_DAYS * 24 * HOUR && e.time <= now)
  const airings = recent.filter((e) => e.kind === 'airing')

  const byRoom = new Map<string, SummaryEntry[]>()
  for (const e of recent) byRoom.set(e.roomId, [...(byRoom.get(e.roomId) ?? []), e])
  let humidMs = 0
  for (const list of byRoom.values()) {
    list.sort((a, b) => a.time - b.time)
    list.forEach((e, i) => {
      if (e.indoor.rh <= threshold) return
      const next = list[i + 1]?.time ?? now
      humidMs += Math.min(next - e.time, HUMID_SPAN_CAP)
    })
  }

  return {
    litres: airings.reduce((sum, e) => sum + (e.litres ?? 0), 0),
    airings: airings.length,
    humidHours: Math.floor(humidMs / HOUR),
  }
}
