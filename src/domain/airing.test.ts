import { describe, expect, it } from 'vitest'
import { completeAiring } from './airing'
import { absoluteHumidity } from './psychro'

const indoor = { t: 20, rh: 60 }
const outdoor = { t: 5, rh: 80 }
const full = ((absoluteHumidity(indoor) - absoluteHumidity(outdoor)) * 40 * 0.8) / 1000

describe('completeAiring', () => {
  const base = { indoor, outdoor, plannedMinutes: 10, volume: 40, calibration: 0.5 }

  it('prorates calibrated and uncalibrated estimates by elapsed / planned', () => {
    const r = completeAiring({ ...base, elapsedMs: 5 * 60_000 })
    expect(r.actualMinutes).toBe(5)
    expect(r.expected).toBeCloseTo(full / 2, 10)
    expect(r.litres).toBeCloseTo(full / 4, 10)
  })

  it('rounds minutes and caps the share at the planned duration', () => {
    const r = completeAiring({ ...base, elapsedMs: 14.6 * 60_000 })
    expect(r.actualMinutes).toBe(15)
    expect(r.expected).toBeCloseTo(full, 10)
  })
})
