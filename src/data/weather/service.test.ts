import { describe, expect, it, vi } from 'vitest'
import type { ForecastHour } from '../../domain/plan'
import { createRepositories } from '../storage'
import { memoryStore } from '../testing'
import { HttpError, type WeatherProvider } from './provider'
import { FRESH_FOR, WeatherService } from './service'

const MIN = 60_000
const NOW = Date.UTC(2026, 11, 10, 12)
const place = { name: 'Wien', country: 'AT', lat: 48.2085, lon: 16.3721 }
const hours: ForecastHour[] = [{ time: NOW, localHour: 13, outdoor: { t: 3, rh: 80 } }]

function setup() {
  const fetchHourly = vi.fn<WeatherProvider['fetchHourly']>(async () => hours)
  const provider = (id: 'openMeteo' | 'brightSky'): WeatherProvider => ({ id, fetchHourly })
  const repos = createRepositories(memoryStore())
  const service = new WeatherService(repos.forecast, {
    openMeteo: provider('openMeteo'),
    brightSky: provider('brightSky'),
  })
  return { service, fetchHourly, repos }
}

describe('WeatherService', () => {
  it('fetches, stores and then serves the snapshot while fresh', async () => {
    const { service, fetchHourly, repos } = setup()
    const first = await service.get(place, 'openMeteo', NOW)
    expect(first).toMatchObject({ fresh: true, error: null })
    expect(first.snapshot).toEqual({
      placeKey: '48.21,16.37',
      provider: 'openMeteo',
      fetchedAt: NOW,
      expiresAt: NOW + FRESH_FOR,
      hours,
    })
    expect(repos.forecast.read().value).toEqual(first.snapshot)

    await service.get(place, 'openMeteo', NOW + FRESH_FOR - 1)
    expect(fetchHourly).toHaveBeenCalledTimes(1)
    await service.get(place, 'openMeteo', NOW + FRESH_FOR)
    expect(fetchHourly).toHaveBeenCalledTimes(2)
  })

  it('treats another place or provider as a cache miss', async () => {
    const { service, fetchHourly } = setup()
    await service.get(place, 'openMeteo', NOW)
    await service.get({ ...place, lat: 47.07 }, 'openMeteo', NOW)
    await service.get({ ...place, lat: 47.07 }, 'brightSky', NOW)
    expect(fetchHourly).toHaveBeenCalledTimes(3)
  })

  it('falls back to the stale snapshot and backs off after a server error', async () => {
    const { service, fetchHourly } = setup()
    await service.get(place, 'openMeteo', NOW)
    fetchHourly.mockRejectedValue(new HttpError(503, null))
    const t = NOW + FRESH_FOR
    const failed = await service.get(place, 'openMeteo', t)
    expect(failed).toMatchObject({ fresh: false, error: 'server', retryAt: t + 10 * MIN })
    expect(failed.snapshot?.fetchedAt).toBe(NOW)

    await service.get(place, 'openMeteo', t + 10 * MIN - 1)
    expect(fetchHourly).toHaveBeenCalledTimes(2)
    await service.get(place, 'openMeteo', t + 10 * MIN)
    expect(fetchHourly).toHaveBeenCalledTimes(3)
  })

  it('honours a Retry-After longer than 10 minutes on 429', async () => {
    const { service, fetchHourly } = setup()
    fetchHourly.mockRejectedValue(new HttpError(429, 60 * MIN))
    expect(await service.get(place, 'openMeteo', NOW)).toMatchObject({
      snapshot: null,
      error: 'server',
      retryAt: NOW + 60 * MIN,
    })
  })

  it('backs off exponentially on network errors, capped at 30 minutes, and resets on success', async () => {
    const { service, fetchHourly } = setup()
    fetchHourly.mockRejectedValue(new TypeError('Failed to fetch'))
    let t = NOW
    const delays: number[] = []
    for (let i = 0; i < 7; i++) {
      const r = await service.get(place, 'openMeteo', t)
      expect(r.error).toBe('network')
      delays.push(((r.retryAt ?? 0) - t) / MIN)
      t = r.retryAt ?? t
    }
    expect(delays).toEqual([1, 2, 4, 8, 16, 30, 30])

    fetchHourly.mockResolvedValue(hours)
    expect((await service.get(place, 'openMeteo', t)).fresh).toBe(true)
    fetchHourly.mockRejectedValue(new TypeError('Failed to fetch'))
    const again = await service.get(place, 'openMeteo', t + FRESH_FOR)
    expect(again.retryAt).toBe(t + FRESH_FOR + MIN)
  })

  it('reports other failures without backoff', async () => {
    const { service, fetchHourly } = setup()
    fetchHourly.mockRejectedValue(new HttpError(400, null))
    expect(await service.get(place, 'openMeteo', NOW)).toMatchObject({
      error: 'failed',
      retryAt: null,
    })
    await service.get(place, 'openMeteo', NOW + 1)
    expect(fetchHourly).toHaveBeenCalledTimes(2)
  })
})
