import { describe, expect, it } from 'vitest'
import { buildPlan, isDaytime, type ForecastHour } from './plan'

const HOUR = 3_600_000
// 2026-01-15 12:00 UTC; local time equals UTC in these fixtures.
const NOW = Date.UTC(2026, 0, 15, 12)
const indoor = { t: 20, rh: 60 }
const wall = { wallClass: 'standard' as const }

/** One hour `offset` hours from NOW with the given outdoor values. */
const hour = (offset: number, t: number, rh: number, rain?: number): ForecastHour => ({
  time: NOW + offset * HOUR,
  localHour: (((12 + offset) % 24) + 24) % 24,
  outdoor: { t, rh },
  precipitationProbability: rain,
})

describe('isDaytime', () => {
  it('covers 07:00 to 21:59', () => {
    expect([6, 7, 21, 22].map(isDaytime)).toEqual([false, true, true, false])
  })
})

describe('buildPlan', () => {
  it('keeps hours from now - 1 h to now + 24 h, sorted', () => {
    const forecast = [-2, 25, 3, -1, 24, 0].map((o) => hour(o, 5, 80))
    const plan = buildPlan({ now: NOW, indoor, wall, forecast })
    expect(plan.hours.map((h) => (h.time - NOW) / HOUR)).toEqual([-1, 0, 3, 24])
  })

  it('excludes rainy and not-drier hours from the candidates', () => {
    const plan = buildPlan({
      now: NOW,
      indoor,
      wall,
      forecast: [hour(0, 5, 80, 50), hour(1, 25, 90), hour(2, 5, 80, 49), hour(3, 5, 80)],
    })
    expect(plan.hours.map((h) => h.candidate)).toEqual([false, false, true, true])
    expect(plan.hours[0]?.result.rain).toBe(true)
  })

  it('prefers daytime, then the largest dRho, then the earlier hour, up to 3', () => {
    const forecast = [
      hour(0, 10, 70), // 12:00 day
      hour(1, 5, 70), // 13:00 day, drier
      hour(2, 5, 70), // 14:00 day, tie with 13:00
      hour(11, -5, 50), // 23:00 night, driest of all
      hour(3, 15, 60), // 15:00 day, least dry
    ]
    const plan = buildPlan({ now: NOW, indoor, wall, forecast })
    expect(plan.best.map((h) => h.localHour)).toEqual([13, 14, 12])
  })

  it('falls back to night hours when no daytime hour qualifies', () => {
    const forecast = [hour(0, 25, 90), hour(11, 0, 80)]
    const plan = buildPlan({ now: NOW, indoor, wall, forecast })
    expect(plan.best.map((h) => h.localHour)).toEqual([23])
  })

  it('reports night risk at the coldest night hour from the current hour on', () => {
    const forecast = [
      hour(-1, -20, 80), // 11:00, past
      hour(11, -2, 80), // 23:00
      hour(15, -6, 80), // 03:00, coldest night hour
      hour(20, -8, 80), // 08:00, colder but daytime
    ]
    const plan = buildPlan({ now: NOW, indoor, wall, forecast })
    expect(plan.nightRisk?.hour.localHour).toBe(3)
    expect(plan.nightRisk?.wall.surfaceT).toBeCloseTo(-6 + 0.7 * 26, 10)
  })

  it('counts the current night hour even when now is past its start', () => {
    const now = NOW + 10.5 * HOUR // 22:30
    const plan = buildPlan({ now, indoor, wall, forecast: [hour(10, -3, 80), hour(11, 0, 80)] })
    expect(plan.nightRisk?.hour.localHour).toBe(22)
  })

  it('returns an empty plan for an empty forecast', () => {
    expect(buildPlan({ now: NOW, indoor, wall, forecast: [] })).toEqual({
      hours: [],
      best: [],
      nightRisk: null,
    })
  })
})
