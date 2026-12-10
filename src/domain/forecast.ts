import type { ForecastHour } from './plan'

const HOUR = 3_600_000

/** The forecast hour containing `now`, or null when the forecast does not cover it. */
export function currentHour<T extends ForecastHour>(hours: readonly T[], now: number): T | null {
  return hours.find((h) => h.time <= now && now < h.time + HOUR) ?? null
}
