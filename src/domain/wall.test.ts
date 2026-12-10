import { describe, expect, it } from 'vitest'
import { dewPoint } from './psychro'
import { checkWall, surfaceTemperature, type WallClass } from './wall'

const indoor = { t: 20, rh: 50 }

describe('surfaceTemperature', () => {
  it.each([
    ['uninsulatedCorner', 0.55],
    ['oldBuilding', 0.65],
    ['standard', 0.7],
    ['insulated', 0.8],
    ['measured', 0.7],
  ] as [WallClass, number][])('%s uses fRsi %f', (wallClass, f) => {
    expect(surfaceTemperature({ indoor, outdoorT: 0, wallClass })).toBeCloseTo(20 * f, 10)
  })

  it('uses the measured surface temperature for the measured class only', () => {
    expect(
      surfaceTemperature({ indoor, outdoorT: 0, wallClass: 'measured', measuredSurfaceT: 11 }),
    ).toBe(11)
    expect(
      surfaceTemperature({ indoor, outdoorT: 0, wallClass: 'standard', measuredSurfaceT: 11 }),
    ).toBe(14)
  })
})

describe('checkWall', () => {
  it('standard wall at 0 °C outside, 20 °C / 50 % inside stays below the mould limit', () => {
    const r = checkWall({ indoor, outdoorT: 0, wallClass: 'standard' })
    expect(r.surfaceT).toBeCloseTo(14, 10)
    expect(r.surfaceRh).toBeCloseTo(73, 0)
    expect(r).toMatchObject({ mould: false, condensation: false })
  })

  it('warns about mould from 80 % surface RH', () => {
    const r = checkWall({ indoor, outdoorT: -5, wallClass: 'oldBuilding' })
    expect(r.surfaceRh).toBeGreaterThanOrEqual(80)
    expect(r.surfaceRh).toBeLessThan(100)
    expect(r).toMatchObject({ mould: true, condensation: false })
  })

  it('caps surface RH at 100 % and flags condensation below the dew point', () => {
    const measuredSurfaceT = dewPoint(indoor) - 1
    const r = checkWall({ indoor, outdoorT: -10, wallClass: 'measured', measuredSurfaceT })
    expect(r.surfaceRh).toBe(100)
    expect(r).toMatchObject({ mould: true, condensation: true })
  })
})
