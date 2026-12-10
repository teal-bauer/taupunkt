import { describe, expect, it } from 'vitest'
import { classify, decide } from './verdict'

const e = 1e-9

describe('classify', () => {
  it.each([
    // deltaRho, rhIn, verdict, explanation
    [0.3 - e, 60, 'keepShut', 'keepShut'],
    [-2, 64.9, 'keepShut', 'keepShut'],
    [0.3 - e, 65, 'keepShut', 'keepShutDehumidify'],
    [0.3, 60, 'short', 'shortMarginal'],
    [1.0 - e, 60, 'short', 'shortMarginal'],
    [1.0, 45, 'open', 'open'],
    [1.0, 45 - e, 'short', 'shortDry'],
    [5, 30, 'short', 'shortDry'],
    [0.3, 44, 'short', 'shortDry'],
  ] as const)('dRho %f, RH %f -> %s / %s', (deltaRho, rh, verdict, explanation) => {
    const r = classify(deltaRho, rh)
    expect(r.verdict).toBe(verdict)
    expect(r.explanation).toBe(explanation)
    expect(r.dehumidifier).toBe(explanation === 'keepShutDehumidify')
  })

  it('flags rain at >= 50 % without changing the verdict', () => {
    expect(classify(2, 60, 50)).toMatchObject({ verdict: 'open', rain: true })
    expect(classify(2, 60, 49.9).rain).toBe(false)
    expect(classify(2, 60).rain).toBe(false)
  })

  it('compares clamped indoor RH', () => {
    expect(classify(0, 150).dehumidifier).toBe(true)
  })
})

describe('decide', () => {
  it('opens on a cold dry day with a humid room', () => {
    const r = decide({ indoor: { t: 20, rh: 60 }, outdoor: { t: 5, rh: 80 } })
    expect(r.deltaRho).toBeCloseTo(10.35 - 5.43, 1)
    expect(r.verdict).toBe('open')
  })

  it('keeps shut when outdoor air holds more water', () => {
    const r = decide({ indoor: { t: 20, rh: 50 }, outdoor: { t: 25, rh: 70 } })
    expect(r.deltaRho).toBeLessThan(0)
    expect(r.verdict).toBe('keepShut')
  })
})
