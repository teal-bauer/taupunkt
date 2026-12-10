import { describe, expect, it } from 'vitest'
import { recommendedMinutes } from './duration'

describe('recommendedMinutes', () => {
  // RH 30 keeps the dew point below 5 °C for all these temperatures.
  it.each([
    [-10, 5],
    [0, 5],
    [5, 5],
    [5.1, 10],
    [10, 10],
    [15, 15],
    [20, 20],
    [20.1, 25],
  ])('%f °C with dry air -> %d min', (t, minutes) => {
    expect(recommendedMinutes({ t, rh: 30 })).toBe(minutes)
  })

  it.each([
    [10, 8],
    [15, 12],
    [20, 16],
    [30, 20],
  ])('%f °C with dew point >= 5 °C -> %d min', (t, minutes) => {
    expect(recommendedMinutes({ t, rh: 90 })).toBe(minutes)
  })

  it('applies the correction exactly at a 5 °C dew point', () => {
    expect(recommendedMinutes({ t: 5, rh: 100 })).toBe(4)
  })
})
