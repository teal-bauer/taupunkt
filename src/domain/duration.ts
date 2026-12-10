import { dewPoint, type Air } from './psychro'

const BANDS: [maxT: number, minutes: number][] = [
  [5, 5],
  [10, 10],
  [15, 15],
  [20, 20],
]

export const HUMID_DEW_POINT = 5
export const HUMID_FACTOR = 0.8
export const MIN_MINUTES = 3

/** Recommended airing minutes from the outdoor air. */
export function recommendedMinutes(outdoor: Air): number {
  const base = BANDS.find(([maxT]) => outdoor.t <= maxT)?.[1] ?? 25
  if (dewPoint(outdoor) < HUMID_DEW_POINT) return base
  return Math.max(MIN_MINUTES, Math.round(base * HUMID_FACTOR))
}
