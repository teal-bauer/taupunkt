const HOUR = 3_600_000
export const SUMMARY_DAYS = 7

/** The parts of a log entry the summary needs. */
export interface SummaryEntry {
  time: number
  kind: 'measurement' | 'airing'
  indoor: { rh: number }
  litres?: number
}

export interface Summary {
  litres: number
  airings: number
  /** Distinct clock hours with an indoor reading at or above the threshold. */
  humidHours: number
}

/** Summary of the entries from the last 7 days up to `now`. */
export function weeklySummary(entries: readonly SummaryEntry[], now: number, threshold: number) {
  const recent = entries.filter((e) => e.time > now - SUMMARY_DAYS * 24 * HOUR && e.time <= now)
  const airings = recent.filter((e) => e.kind === 'airing')
  const humid = new Set(
    recent.filter((e) => e.indoor.rh >= threshold).map((e) => Math.floor(e.time / HOUR)),
  )
  return {
    litres: airings.reduce((sum, e) => sum + (e.litres ?? 0), 0),
    airings: airings.length,
    humidHours: humid.size,
  } satisfies Summary
}
