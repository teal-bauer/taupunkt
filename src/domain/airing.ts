import { absoluteHumidity, type Air } from './psychro'
import { estimateLitres, prorate } from './water'

export interface AiringInput {
  indoor: Air
  outdoor: Air
  plannedMinutes: number
  elapsedMs: number
  /** Room volume in m³. */
  volume: number
  calibration: number
}

export interface AiringResult {
  actualMinutes: number
  /** Calibrated, prorated estimate for the log. */
  litres: number
  /** Uncalibrated, prorated estimate, the reference for a later calibration. */
  expected: number
}

/** Result of an airing that ran `elapsedMs` of `plannedMinutes`. */
export function completeAiring(input: AiringInput): AiringResult {
  const deltaRho = absoluteHumidity(input.indoor) - absoluteHumidity(input.outdoor)
  const elapsedMinutes = input.elapsedMs / 60_000
  const share = (factor: number) =>
    prorate(estimateLitres(deltaRho, input.volume, factor), elapsedMinutes, input.plannedMinutes)
  return {
    actualMinutes: Math.round(elapsedMinutes),
    litres: share(input.calibration),
    expected: share(1),
  }
}
