import { describe, expect, it } from 'vitest'
import { buildPlan, type ForecastHour } from './plan'
import { afterReminder, dueReminder } from './reminder'

const H = 3_600_000
const START = Date.UTC(2026, 0, 15, 12) // local = UTC in this fixture
const hour = (offset: number, t: number, rh: number): ForecastHour => ({
  time: START + offset * H,
  localHour: 12 + offset,
  outdoor: { t, rh },
})
// 12:00 best (driest), 13:00 and 14:00 also good, 15:00 short only.
const forecast = [hour(0, 0, 70), hour(1, 3, 75), hour(2, 4, 75), hour(3, 5, 75), hour(4, 17, 80)]
const plan = () =>
  buildPlan({ now: START, indoor: { t: 20, rh: 60 }, wall: { wallClass: 'standard' }, forecast })
const fresh = { day: '', count: 0, lastSlot: 0 }

describe('dueReminder', () => {
  it('fires during the best and also-good hours', () => {
    expect(dueReminder(plan(), START + 10, 'd', fresh)?.time).toBe(START)
    expect(dueReminder(plan(), START + H, 'd', fresh)?.time).toBe(START + H)
  })

  it('stays quiet for other hours and outside the forecast', () => {
    expect(dueReminder(plan(), START + 3 * H, 'd', fresh)).toBeNull()
    expect(dueReminder(plan(), START + 4 * H, 'd', fresh)).toBeNull()
    expect(dueReminder(plan(), START + 9 * H, 'd', fresh)).toBeNull()
  })

  it('stays quiet at night even for the best hour', () => {
    const night = forecast.map((h) => ({ ...h, localHour: 23 }))
    const p = buildPlan({
      now: START,
      indoor: { t: 20, rh: 60 },
      wall: { wallClass: 'standard' },
      forecast: night,
    })
    expect(dueReminder(p, START, 'd', fresh)).toBeNull()
  })

  it('reminds once per slot and at most 3 times a day', () => {
    const once = afterReminder(fresh, 'd', START)
    expect(once).toEqual({ day: 'd', count: 1, lastSlot: START })
    expect(dueReminder(plan(), START + 60_000, 'd', once)).toBeNull()

    const full = { day: 'd', count: 3, lastSlot: 0 }
    expect(dueReminder(plan(), START, 'd', full)).toBeNull()
    expect(dueReminder(plan(), START, 'e', full)?.time).toBe(START)
    expect(afterReminder(full, 'e', START).count).toBe(1)
    expect(afterReminder(once, 'd', START + H)).toEqual({ day: 'd', count: 2, lastSlot: START + H })
  })
})
