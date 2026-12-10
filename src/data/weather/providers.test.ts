import { describe, expect, it, vi } from 'vitest'
import { dewPoint } from '../../domain/psychro'
import { brightSky } from './brightSky'
import brightSkyFixture from './fixtures/bright-sky.json'
import openMeteoFixture from './fixtures/open-meteo.json'
import { openMeteo } from './openMeteo'
import {
  HttpError,
  localHour,
  parseRetryAfter,
  placeKey,
  ResponseFormatError,
  type Fetch,
} from './provider'

const place = {
  name: 'Berlin',
  country: 'DE',
  lat: 52.5244,
  lon: 13.4105,
  timezone: 'Europe/Berlin',
}
const NOW = Date.UTC(2026, 11, 10, 13, 20)

const jsonFetch = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  vi.fn<Fetch>(async () => new Response(JSON.stringify(body), { status, headers }))

describe('openMeteo', () => {
  it('requests rounded coordinates and the hourly fields without custom headers', async () => {
    const fetchFn = jsonFetch(openMeteoFixture)
    await openMeteo(fetchFn).fetchHourly(place, NOW)
    const url = new URL(fetchFn.mock.calls[0]?.[0] ?? '')
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: '52.52',
      longitude: '13.41',
      hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability',
      timezone: 'auto',
      timeformat: 'unixtime',
      past_hours: '1',
      forecast_hours: '25',
    })
  })

  it('normalises hours, skipping incomplete ones', async () => {
    const hours = await openMeteo(jsonFetch(openMeteoFixture)).fetchHourly(place, NOW)
    expect(hours).toEqual([
      {
        time: 1796904000000,
        localHour: 13,
        outdoor: { t: 7.5, rh: 88 },
        precipitationProbability: 80,
      },
      {
        time: 1796907600000,
        localHour: 14,
        outdoor: { t: 7.6, rh: 88 },
        precipitationProbability: undefined,
      },
      {
        time: 1796914800000,
        localHour: 16,
        outdoor: { t: 7.5, rh: 91 },
        precipitationProbability: 45,
      },
    ])
  })

  it('throws HttpError with Retry-After on rate limiting', async () => {
    const fetchFn = jsonFetch({ error: true }, 429, { 'Retry-After': '120' })
    await expect(openMeteo(fetchFn).fetchHourly(place, NOW)).rejects.toEqual(
      new HttpError(429, 120_000),
    )
  })

  it('rejects unexpected bodies', async () => {
    await expect(
      openMeteo(jsonFetch({ hourly: {} })).fetchHourly(place, NOW),
    ).rejects.toBeInstanceOf(ResponseFormatError)
  })
})

describe('brightSky', () => {
  it('requests the last hour to 25 hours ahead', async () => {
    const fetchFn = jsonFetch(brightSkyFixture)
    await brightSky(fetchFn).fetchHourly(place, NOW)
    const url = new URL(fetchFn.mock.calls[0]?.[0] ?? '')
    expect(url.origin + url.pathname).toBe('https://api.brightsky.dev/weather')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: '52.52',
      lon: '13.41',
      date: '2026-12-10T12:20:00.000Z',
      last_date: '2026-12-11T14:20:00.000Z',
    })
  })

  it('derives missing humidity from the dew point and skips unusable hours', async () => {
    const hours = await brightSky(jsonFetch(brightSkyFixture)).fetchHourly(place, NOW)
    expect(hours.map((h) => [h.localHour, h.precipitationProbability])).toEqual([
      [14, 76],
      [15, undefined],
    ])
    expect(hours[0]?.outdoor).toEqual({ t: 7.5, rh: 95 })
    expect(dewPoint(hours[1]?.outdoor ?? { t: 0, rh: 0 })).toBeCloseTo(7.0, 6)
  })

  it('rejects unexpected bodies', async () => {
    await expect(brightSky(jsonFetch([])).fetchHourly(place, NOW)).rejects.toBeInstanceOf(
      ResponseFormatError,
    )
  })
})

describe('helpers', () => {
  it('parses Retry-After seconds and HTTP dates', () => {
    expect(parseRetryAfter(null, NOW)).toBeNull()
    expect(parseRetryAfter(' 30 ', NOW)).toBe(30_000)
    expect(parseRetryAfter(new Date(NOW + 90_000).toUTCString(), NOW)).toBe(90_000)
    expect(parseRetryAfter(new Date(NOW - 5_000).toUTCString(), NOW)).toBe(0)
    expect(parseRetryAfter('soon', NOW)).toBeNull()
  })

  it('builds the place key from rounded coordinates', () => {
    expect(placeKey(place)).toBe('52.52,13.41')
    expect(placeKey({ ...place, lat: 48.1, lon: -0.006 })).toBe('48.10,-0.01')
  })

  it('computes the local hour in a time zone', () => {
    expect(localHour(Date.UTC(2026, 6, 1, 22), 'Europe/Berlin')).toBe(0)
    expect(localHour(Date.UTC(2026, 0, 1, 22), 'Europe/Berlin')).toBe(23)
  })
})
