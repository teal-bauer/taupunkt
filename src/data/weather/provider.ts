import type { ForecastHour } from '../../domain/plan'
import type { Place } from '../model'

export type ProviderId = 'openMeteo' | 'brightSky'

export interface WeatherProvider {
  id: ProviderId
  /** Hourly forecast covering at least the last hour and the next 24 hours. */
  fetchHourly(place: Place, now: number): Promise<ForecastHour[]>
}

export type Fetch = (url: string) => Promise<Response>

/** Non-OK HTTP response; `retryAfterMs` from a Retry-After header, if any. */
export class HttpError extends Error {
  readonly status: number
  readonly retryAfterMs: number | null

  constructor(status: number, retryAfterMs: number | null) {
    super(`HTTP ${status}`)
    this.name = 'HttpError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

/** Unexpected response body. */
export class ResponseFormatError extends Error {
  constructor(provider: ProviderId) {
    super(`unexpected ${provider} response`)
    this.name = 'ResponseFormatError'
  }
}

/** Retry-After as delay in ms: delta seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (value === null) return null
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000
  const date = Date.parse(value)
  return Number.isNaN(date) ? null : Math.max(0, date - now)
}

export async function getJson(fetchFn: Fetch, url: string, now: number): Promise<unknown> {
  const response = await fetchFn(url)
  if (!response.ok) {
    throw new HttpError(response.status, parseRetryAfter(response.headers.get('Retry-After'), now))
  }
  return response.json()
}

/** Coordinates rounded to two decimals (about 1 km), as sent to providers and used as cache key. */
export const round2 = (x: number) => Math.round(x * 100) / 100
export const placeKey = (place: Place) =>
  `${round2(place.lat).toFixed(2)},${round2(place.lon).toFixed(2)}`

/** Hour of day (0-23) of `time` in `timeZone`; the device zone when undefined. */
export function localHour(time: number, timeZone?: string): number {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone })
    .formatToParts(time)
    .find((p) => p.type === 'hour')?.value
  return Number(hour)
}
