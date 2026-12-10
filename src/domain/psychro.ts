export const T_MIN = -30
export const T_MAX = 50
export const RH_MIN = 1
export const RH_MAX = 100

/** Air state: temperature in °C, relative humidity in %. */
export interface Air {
  t: number
  rh: number
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))

const clampT = (t: number) => clamp(t, T_MIN, T_MAX)
const clampRh = (rh: number) => clamp(rh, RH_MIN, RH_MAX)

/** Saturation vapour pressure in hPa: Sonntag 1990 over water, WMO over ice below 0 °C. */
export function saturationVapourPressure(t: number): number {
  const tc = clampT(t)
  return tc < 0
    ? 6.112 * Math.exp((22.46 * tc) / (272.62 + tc))
    : 6.112 * Math.exp((17.62 * tc) / (243.12 + tc))
}

/** Actual vapour pressure in hPa. */
export function vapourPressure({ t, rh }: Air): number {
  return (saturationVapourPressure(t) * clampRh(rh)) / 100
}

/** Absolute humidity in g/m³. */
export function absoluteHumidity(air: Air): number {
  return (216.7 * vapourPressure(air)) / (273.15 + clampT(air.t))
}

/** Dew point in °C, Magnus inversion over water. */
export function dewPoint(air: Air): number {
  const g = Math.log(vapourPressure(air) / 6.112)
  return (243.12 * g) / (17.62 - g)
}

/** Relative humidity in % from temperature and dew point (inverse of `dewPoint`), capped at 100. */
export function relativeHumidityFromDewPoint(t: number, td: number): number {
  const e = 6.112 * Math.exp((17.62 * td) / (243.12 + td))
  return Math.min(100, (100 * e) / saturationVapourPressure(t))
}

/**
 * Temperature at which the saturation vapour pressure equals `e` (hPa), using the same water/ice
 * branches as `saturationVapourPressure`.
 */
export function saturationTemperature(e: number): number {
  const g = Math.log(e / 6.112)
  const overWater = (243.12 * g) / (17.62 - g)
  return overWater >= 0 ? overWater : (272.62 * g) / (22.46 - g)
}

/** Surface temperature at which the air at the surface reaches `limit` % RH (mould criterion). */
export function surfaceLimitTemperature(air: Air, limit = 80): number {
  return saturationTemperature((vapourPressure(air) * 100) / limit)
}
