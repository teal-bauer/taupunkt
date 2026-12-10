import { describe, expect, it } from 'vitest'
import { absoluteHumidity } from './psychro'
import { estimateLitres, observedLitres, prorate, updateCalibration } from './water'

describe('estimateLitres', () => {
  it('is dRho * volume * 0.8 * f / 1000', () => {
    expect(estimateLitres(5, 50)).toBeCloseTo(0.2, 10)
    expect(estimateLitres(5, 50, 0.5)).toBeCloseTo(0.1, 10)
  })

  it('never goes negative', () => {
    expect(estimateLitres(-3, 50)).toBe(0)
  })
})

describe('observedLitres', () => {
  it('is the absolute humidity drop times volume', () => {
    const before = { t: 20, rh: 60 }
    const after = { t: 19, rh: 50 }
    const drop = absoluteHumidity(before) - absoluteHumidity(after)
    expect(observedLitres(before, after, 40)).toBeCloseTo((drop * 40) / 1000, 10)
  })
})

describe('updateCalibration', () => {
  it('averages the old factor with the observed ratio', () => {
    expect(updateCalibration(1, 0.1, 0.2)).toBeCloseTo(0.75, 10)
  })

  it('clamps to [0.2, 1.2]', () => {
    expect(updateCalibration(1, 1, 0.1)).toBe(1.2)
    expect(updateCalibration(0.2, -0.5, 0.1)).toBe(0.2)
  })

  it('keeps the factor when nothing was expected', () => {
    expect(updateCalibration(0.9, 0.1, 0)).toBe(0.9)
  })
})

describe('prorate', () => {
  it('scales by elapsed / planned within [0, 1]', () => {
    expect(prorate(0.2, 5, 10)).toBeCloseTo(0.1, 10)
    expect(prorate(0.2, 15, 10)).toBe(0.2)
    expect(prorate(0.2, -1, 10)).toBe(0)
    expect(prorate(0.2, 3, 0)).toBe(0.2)
  })
})
