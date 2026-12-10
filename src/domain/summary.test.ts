import { describe, expect, it } from 'vitest'
import { weeklySummary, type SummaryEntry } from './summary'

const H = 3_600_000
const NOW = 1000 * H

const measurement = (time: number, rh: number, roomId = 'a'): SummaryEntry => ({
  time,
  roomId,
  kind: 'measurement',
  indoor: { rh },
})
const airing = (time: number, litres: number, rh = 50, roomId = 'a'): SummaryEntry => ({
  time,
  roomId,
  kind: 'airing',
  indoor: { rh },
  litres,
})

describe('weeklySummary', () => {
  it('sums litres and counts airings in [now - 7 d, now]', () => {
    const s = weeklySummary(
      [
        airing(NOW - 168 * H - 1, 1),
        airing(NOW - 168 * H, 0.2),
        airing(NOW, 0.05),
        airing(NOW + 1, 9),
      ],
      NOW,
      60,
    )
    expect(s.litres).toBeCloseTo(0.25, 10)
    expect(s.airings).toBe(2)
  })

  it('weights humid readings by the time until the next reading or now', () => {
    const t0 = NOW - 4 * H
    expect(
      weeklySummary([measurement(t0, 70), measurement(t0 + 3 * H, 70)], NOW, 60).humidHours,
    ).toBe(4)
  })

  it('stops a humid stretch at the next reading of the same room, of either kind', () => {
    const t0 = NOW - 10 * H
    const s = weeklySummary(
      [measurement(t0, 70), measurement(t0 + 1 * H, 70, 'b'), airing(t0 + 2 * H, 0.1, 50)],
      NOW,
      60,
    )
    // Room a: 2 h until its airing (below threshold). Room b: 9 h until now.
    expect(s.humidHours).toBe(11)
  })

  it('caps each reading at 12 h, compares strictly and floors the total', () => {
    expect(weeklySummary([measurement(NOW - 30 * H, 70)], NOW, 60).humidHours).toBe(12)
    expect(weeklySummary([measurement(NOW - 5 * H, 60)], NOW, 60).humidHours).toBe(0)
    expect(weeklySummary([measurement(NOW - 1.9 * H, 61)], NOW, 60).humidHours).toBe(1)
  })

  it('counts humid airings too and handles missing litres and an empty log', () => {
    expect(weeklySummary([airing(NOW - 2 * H, 0, 80)], NOW, 60).humidHours).toBe(2)
    expect(weeklySummary([{ ...airing(NOW, 0), litres: undefined }], NOW, 60).litres).toBe(0)
    expect(weeklySummary([], NOW, 60)).toEqual({ litres: 0, airings: 0, humidHours: 0 })
  })
})
