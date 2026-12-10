import { absoluteHumidity, clamp, type Air } from './psychro'

export const EXCHANGE_EFFECTIVENESS = 0.8
export const CALIBRATION_MIN = 0.2
export const CALIBRATION_MAX = 1.2

/** Estimated litres removed by one exchange of the room air. */
export function estimateLitres(deltaRho: number, volume: number, factor = 1): number {
  return (Math.max(deltaRho, 0) * volume * EXCHANGE_EFFECTIVENESS * factor) / 1000
}

/** Litres actually removed according to indoor measurements before and after airing. */
export function observedLitres(before: Air, after: Air, volume: number): number {
  return ((absoluteHumidity(before) - absoluteHumidity(after)) * volume) / 1000
}

/** Updated room calibration factor; `expected` is the uncalibrated estimate. */
export function updateCalibration(factor: number, observed: number, expected: number): number {
  if (expected <= 0) return factor
  return clamp(0.5 * factor + (0.5 * observed) / expected, CALIBRATION_MIN, CALIBRATION_MAX)
}

/** Share of the estimate credited when an airing ran `elapsed` of `planned` minutes. */
export function prorate(litres: number, elapsed: number, planned: number): number {
  if (planned <= 0) return litres
  return litres * clamp(elapsed / planned, 0, 1)
}
