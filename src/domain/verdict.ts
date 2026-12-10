import { absoluteHumidity, clamp, RH_MAX, RH_MIN, type Air } from './psychro'

export type Verdict = 'open' | 'short' | 'keepShut'

/** Which explanation the UI shows for a verdict. */
export type Explanation = 'open' | 'shortDry' | 'shortMarginal' | 'keepShut' | 'keepShutDehumidify'

export const SHUT_BELOW = 0.3
export const OPEN_FROM = 1.0
export const DRY_INDOOR_RH = 45
export const DEHUMIDIFIER_RH = 65
export const RAIN_PROBABILITY = 50

export interface VerdictInput {
  indoor: Air
  outdoor: Air
  /** Precipitation probability in %, if known. */
  precipitationProbability?: number
}

export interface VerdictResult {
  verdict: Verdict
  explanation: Explanation
  /** rho_in - rho_out in g/m³; positive means outdoor air is drier. */
  deltaRho: number
  dehumidifier: boolean
  rain: boolean
}

export function decide({ indoor, outdoor, precipitationProbability }: VerdictInput): VerdictResult {
  return classify(
    absoluteHumidity(indoor) - absoluteHumidity(outdoor),
    indoor.rh,
    precipitationProbability,
  )
}

/** Decision table on the absolute humidity difference and indoor RH. */
export function classify(
  deltaRho: number,
  indoorRh: number,
  precipitationProbability?: number,
): VerdictResult {
  const rhIn = clamp(indoorRh, RH_MIN, RH_MAX)
  const rain = (precipitationProbability ?? 0) >= RAIN_PROBABILITY

  if (deltaRho < SHUT_BELOW) {
    const dehumidifier = rhIn >= DEHUMIDIFIER_RH
    return {
      verdict: 'keepShut',
      explanation: dehumidifier ? 'keepShutDehumidify' : 'keepShut',
      deltaRho,
      dehumidifier,
      rain,
    }
  }
  if (rhIn >= DRY_INDOOR_RH && deltaRho >= OPEN_FROM) {
    return { verdict: 'open', explanation: 'open', deltaRho, dehumidifier: false, rain }
  }
  return {
    verdict: 'short',
    explanation: rhIn < DRY_INDOOR_RH ? 'shortDry' : 'shortMarginal',
    deltaRho,
    dehumidifier: false,
    rain,
  }
}
