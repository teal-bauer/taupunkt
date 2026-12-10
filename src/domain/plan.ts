import { recommendedMinutes } from './duration'
import type { Air } from './psychro'
import { decide, RAIN_PROBABILITY, SHUT_BELOW, type VerdictResult } from './verdict'
import { checkWall, type WallInput, type WallResult } from './wall'

const HOUR = 3_600_000
export const DAY_START_HOUR = 7
export const DAY_END_HOUR = 21
export const BEST_HOURS = 3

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
  /** Best hours in order of preference. */
  best: PlanHour[]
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

  const best = hours
    .filter((h) => h.candidate)
    .sort(
      (a, b) =>
        Number(b.daytime) - Number(a.daytime) ||
        b.result.deltaRho - a.result.deltaRho ||
        a.time - b.time,
    )
    .slice(0, BEST_HOURS)

  const coldestNight = hours
    .filter((h) => !h.daytime && h.time + HOUR > now)
    .reduce<PlanHour | null>((min, h) => (!min || h.outdoor.t < min.outdoor.t ? h : min), null)

  return {
    hours,
    best,
    nightRisk: coldestNight && {
      hour: coldestNight,
      wall: checkWall({ ...wall, indoor, outdoorT: coldestNight.outdoor.t }),
    },
  }
}
