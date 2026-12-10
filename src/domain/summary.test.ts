import { describe, expect, it } from 'vitest'
import { weeklySummary, type SummaryEntry } from './summary'

const H = 3_600_000
const NOW = 1000 * H

const measurement = (time: number, rh: number): SummaryEntry => ({
  time,
  kind: 'measurement',
  indoor: { rh },
})
const airing = (time: number, litres: number, rh = 50): SummaryEntry => ({
  time,
  kind: 'airing',
  indoor: { rh },
  litres,
})

describe('weeklySummary', () => {
  it('sums litres and counts airings within the last 7 days', () => {
    const s = weeklySummary(
      [airing(NOW - 168 * H, 1), airing(NOW - 167 * H, 0.2), airing(NOW, 0.05), airing(NOW + 1, 9)],
      NOW,
      60,
    )
    expect(s.litres).toBeCloseTo(0.25, 10)
    expect(s.airings).toBe(2)
  })

  it('counts distinct clock hours with a humid reading, airings included', () => {
    const s = weeklySummary(
      [
        measurement(NOW - 2 * H + 1, 60),
        measurement(NOW - 2 * H + 2, 75),
        measurement(NOW - 1 * H, 59.9),
        airing(NOW - 5 * H, 0.1, 70),
      ],
      NOW,
      60,
    )
    expect(s.humidHours).toBe(2)
  })

  it('treats missing litres as zero and handles an empty log', () => {
    expect(weeklySummary([{ ...airing(NOW, 0), litres: undefined }], NOW, 60).litres).toBe(0)
    expect(weeklySummary([], NOW, 60)).toEqual({ litres: 0, airings: 0, humidHours: 0 })
  })
})
