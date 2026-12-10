import { describe, expect, it } from 'vitest'
import { currentHour } from './forecast'

const hour = (time: number) => ({ time, localHour: 0, outdoor: { t: 0, rh: 50 } })

describe('currentHour', () => {
  const hours = [hour(0), hour(3_600_000)]

  it('finds the hour containing now', () => {
    expect(currentHour(hours, 0)).toBe(hours[0])
    expect(currentHour(hours, 3_599_999)).toBe(hours[0])
    expect(currentHour(hours, 3_600_000)).toBe(hours[1])
  })

  it('returns null outside the forecast', () => {
    expect(currentHour(hours, -1)).toBeNull()
    expect(currentHour(hours, 7_200_000)).toBeNull()
  })
})
