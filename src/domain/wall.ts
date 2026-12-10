import { saturationVapourPressure, vapourPressure, type Air } from './psychro'

export type WallClass = 'uninsulatedCorner' | 'oldBuilding' | 'standard' | 'insulated' | 'measured'

export const F_RSI: Record<WallClass, number> = {
  uninsulatedCorner: 0.55,
  oldBuilding: 0.65,
  standard: 0.7,
  insulated: 0.8,
  measured: 0.7,
}

export const MOULD_RH = 80

export interface WallInput {
  indoor: Air
  outdoorT: number
  wallClass: WallClass
  /** Measured inner surface temperature; used with the `measured` class. */
  measuredSurfaceT?: number
}

export interface WallResult {
  surfaceT: number
  /** Relative humidity at the surface in %, capped at 100. */
  surfaceRh: number
  mould: boolean
  condensation: boolean
}

export function surfaceTemperature({ indoor, outdoorT, wallClass, measuredSurfaceT }: WallInput) {
  if (wallClass === 'measured' && measuredSurfaceT !== undefined) return measuredSurfaceT
  return outdoorT + F_RSI[wallClass] * (indoor.t - outdoorT)
}

export function checkWall(input: WallInput): WallResult {
  const surfaceT = surfaceTemperature(input)
  const rawRh = (100 * vapourPressure(input.indoor)) / saturationVapourPressure(surfaceT)
  return {
    surfaceT,
    surfaceRh: Math.min(100, rawRh),
    mould: rawRh >= MOULD_RH,
    condensation: rawRh >= 100,
  }
}
