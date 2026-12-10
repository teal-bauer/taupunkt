import { describe, expect, it } from 'vitest'
import {
  absoluteHumidity,
  dewPoint,
  relativeHumidityFromDewPoint,
  saturationTemperature,
  saturationVapourPressure,
  surfaceLimitTemperature,
  vapourPressure,
} from './psychro'

describe('saturationVapourPressure', () => {
  // Psychrometric table values over water (0-30 °C) and over ice (-10 °C), within 0.5 %.
  it.each([
    [0, 6.112],
    [10, 12.27],
    [20, 23.37],
    [30, 42.43],
    [-10, 2.6],
  ])('es(%d °C) ≈ %f hPa', (t, expected) => {
    expect(saturationVapourPressure(t)).toBeCloseTo(expected, 0)
    expect(Math.abs(saturationVapourPressure(t) / expected - 1)).toBeLessThan(0.005)
  })

  it('uses the ice branch below 0 °C, which is lower than over water', () => {
    const overWater = 6.112 * Math.exp((17.62 * -10) / (243.12 - 10))
    expect(saturationVapourPressure(-10)).toBeLessThan(overWater)
  })

  it('is continuous at 0 °C', () => {
    expect(saturationVapourPressure(-1e-9)).toBeCloseTo(saturationVapourPressure(0), 6)
  })

  it('clamps temperature to [-30, 50]', () => {
    expect(saturationVapourPressure(-60)).toBe(saturationVapourPressure(-30))
    expect(saturationVapourPressure(80)).toBe(saturationVapourPressure(50))
  })

  it('increases monotonically', () => {
    for (let t = -30; t < 50; t += 0.5) {
      expect(saturationVapourPressure(t + 0.5)).toBeGreaterThan(saturationVapourPressure(t))
    }
  })
})

describe('dewPoint and absoluteHumidity', () => {
  it('20 °C / 50 % gives Td ≈ 9.25 °C and rho ≈ 8.6 g/m³', () => {
    expect(dewPoint({ t: 20, rh: 50 })).toBeCloseTo(9.25, 1)
    expect(absoluteHumidity({ t: 20, rh: 50 })).toBeCloseTo(8.6, 1)
  })

  it('25 °C / 60 % gives Td ≈ 16.7 °C', () => {
    expect(dewPoint({ t: 25, rh: 60 })).toBeCloseTo(16.7, 1)
  })

  it('dew point equals air temperature at saturation above 0 °C', () => {
    for (const t of [0, 5, 15, 30, 50]) expect(dewPoint({ t, rh: 100 })).toBeCloseTo(t, 6)
  })

  it('dew point never exceeds air temperature', () => {
    for (let t = -30; t <= 50; t += 5) {
      for (let rh = 1; rh <= 100; rh += 9) expect(dewPoint({ t, rh })).toBeLessThanOrEqual(t + 1e-9)
    }
  })

  it('clamps relative humidity to [1, 100]', () => {
    expect(vapourPressure({ t: 20, rh: 0 })).toBe(vapourPressure({ t: 20, rh: 1 }))
    expect(vapourPressure({ t: 20, rh: 130 })).toBe(vapourPressure({ t: 20, rh: 100 }))
  })

  it('absolute humidity grows with temperature at constant RH', () => {
    expect(absoluteHumidity({ t: 25, rh: 50 })).toBeGreaterThan(absoluteHumidity({ t: 20, rh: 50 }))
  })
})

describe('relativeHumidityFromDewPoint', () => {
  it('inverts dewPoint', () => {
    for (const [t, rh] of [
      [20, 50],
      [-5, 80],
      [7.5, 95],
    ] as const) {
      expect(relativeHumidityFromDewPoint(t, dewPoint({ t, rh }))).toBeCloseTo(rh, 6)
    }
  })

  it('caps at 100 % when the dew point exceeds the temperature', () => {
    expect(relativeHumidityFromDewPoint(5, 6)).toBe(100)
  })
})

describe('saturationTemperature and surfaceLimitTemperature', () => {
  it('inverts saturationVapourPressure on both branches', () => {
    for (const t of [-25, -5, -0.5, 0, 12.3, 40]) {
      expect(saturationTemperature(saturationVapourPressure(t))).toBeCloseTo(t, 9)
    }
  })

  it('gives the surface temperature where surface RH reaches the limit', () => {
    const air = { t: 20, rh: 50 }
    const theta = surfaceLimitTemperature(air)
    expect((100 * vapourPressure(air)) / saturationVapourPressure(theta)).toBeCloseTo(80, 9)
    expect(theta).toBeGreaterThan(dewPoint(air))
    expect(surfaceLimitTemperature(air, 100)).toBeCloseTo(dewPoint(air), 9)
  })
})
