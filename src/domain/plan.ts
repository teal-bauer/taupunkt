import { recommendedMinutes } from './duration'
import type { Air } from './psychro'
import { decide, RAIN_PROBABILITY, SHUT_BELOW, type VerdictResult } from './verdict'
import { checkWall, type WallInput, type WallResult } from './wall'

const HOUR = 3_600_000
export const DAY_START_HOUR = 7
export const DAY_END_HOUR = 21
export const ALSO_GOOD_MAX = 2

export interface ForecastHour {
  /** Start of the hour, epoch milliseconds. */
  time: number
  /** Hour of day (0-23) in the place's local time. */
  localHour: number
  outdoor: Air
  precipitationProbability?: number
}

export interface PlanHour extends ForecastHour {
  result: VerdictResult
  minutes: number
  daytime: boolean
  candidate: boolean
}

export interface NightRisk {
  hour: PlanHour
  wall: WallResult
}

export interface Plan {
  hours: PlanHour[]
  /**
   * The driest daytime candidate; the driest candidate of any hour only when no daytime hour
   * qualifies. `null` when the forecast has no candidate at all.
   */
  best: PlanHour | null
  /** Up to two further daytime candidates, driest first. Empty when no daytime hour qualifies. */
  alsoGood: PlanHour[]
  nightRisk: NightRisk | null
}

export interface PlanInput {
  now: number
  indoor: Air
  wall: Omit<WallInput, 'indoor' | 'outdoorT'>
  forecast: ForecastHour[]
}

export const isDaytime = (localHour: number) =>
  localHour >= DAY_START_HOUR && localHour <= DAY_END_HOUR

/** Driest first; ties keep the earlier hour. */
const byDeltaRhoDesc = (a: PlanHour, b: PlanHour) =>
  b.result.deltaRho - a.result.deltaRho || a.time - b.time

/** Highest dRho, keeping the earliest hour on a tie (the hours are time-sorted). */
const highestDeltaRho = (list: PlanHour[]): PlanHour | null =>
  list.reduce<PlanHour | null>(
    (max, h) => (!max || h.result.deltaRho > max.result.deltaRho ? h : max),
    null,
  )

export function buildPlan({ now, indoor, wall, forecast }: PlanInput): Plan {
  const hours = forecast
    .filter((h) => h.time >= now - HOUR && h.time <= now + 24 * HOUR)
    .sort((a, b) => a.time - b.time)
    .map((h): PlanHour => {
      const result = decide({
        indoor,
        outdoor: h.outdoor,
        precipitationProbability: h.precipitationProbability,
      })
      return {
        ...h,
        result,
        minutes: recommendedMinutes(h.outdoor),
        daytime: isDaytime(h.localHour),
        candidate:
          (h.precipitationProbability ?? 0) < RAIN_PROBABILITY && result.deltaRho >= SHUT_BELOW,
      }
    })

  const candidates = hours.filter((h) => h.candidate)
  const daytimeCandidates = candidates.filter((h) => h.daytime)

  // The best hour is the driest daytime candidate; night hours only count when no daytime hour
  // qualifies. The "also good" list is derived from the daytime candidates alone and excludes the
  // best hour, so it is empty in the night-fallback case.
  const best = highestDeltaRho(daytimeCandidates.length > 0 ? daytimeCandidates : candidates)
  const alsoGood = daytimeCandidates
    .filter((h) => h !== best)
    .sort(byDeltaRhoDesc)
    .slice(0, ALSO_GOOD_MAX)

  // Every night hour of the window belongs to the night risk, including the one that ended exactly
  // at `now` when `now` falls on the hour.
  const coldestNight = hours
    .filter((h) => !h.daytime)
    .reduce<PlanHour | null>((min, h) => (!min || h.outdoor.t < min.outdoor.t ? h : min), null)

  return {
    hours,
    best,
    alsoGood,
    nightRisk: coldestNight && {
      hour: coldestNight,
      wall: checkWall({ ...wall, indoor, outdoorT: coldestNight.outdoor.t }),
    },
  }
}
