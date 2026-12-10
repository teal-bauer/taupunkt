import type { ForecastSnapshot, Place } from '../model'
import type { Repository } from '../storage'
import { HttpError, placeKey, type ProviderId, type WeatherProvider } from './provider'

const MINUTE = 60_000
export const FRESH_FOR = 30 * MINUTE
export const SERVER_BACKOFF = 10 * MINUTE
export const NETWORK_BACKOFF_MIN = MINUTE
export const NETWORK_BACKOFF_MAX = 30 * MINUTE

export type ForecastError = 'network' | 'server' | 'failed'

export interface ForecastResult {
  /** Snapshot for the requested place and provider, possibly stale; null when none exists. */
  snapshot: ForecastSnapshot | null
  fresh: boolean
  /** Why no fresh data could be fetched, if that was the case. */
  error: ForecastError | null
  /** Earliest time the service will contact the provider again after a failure. */
  retryAt: number | null
}

/** Forecast access with a stored snapshot, freshness window and failure backoff. */
export class WeatherService {
  private retryAt = 0
  private networkFailures = 0
  private lastError: ForecastError | null = null
  private readonly repo: Repository<ForecastSnapshot | null>
  private readonly providers: Record<ProviderId, WeatherProvider>

  constructor(
    repo: Repository<ForecastSnapshot | null>,
    providers: Record<ProviderId, WeatherProvider>,
  ) {
    this.repo = repo
    this.providers = providers
  }

  /** Stored snapshot for this place and provider, regardless of age. */
  cached(place: Place, provider: ProviderId): ForecastSnapshot | null {
    const snapshot = this.repo.read().value
    return snapshot?.placeKey === placeKey(place) && snapshot.provider === provider
      ? snapshot
      : null
  }

  async get(place: Place, provider: ProviderId, now: number): Promise<ForecastResult> {
    const cached = this.cached(place, provider)
    if (cached && now < cached.expiresAt) {
      return { snapshot: cached, fresh: true, error: null, retryAt: null }
    }
    if (now < this.retryAt) {
      return { snapshot: cached, fresh: false, error: this.lastError, retryAt: this.retryAt }
    }
    try {
      const hours = await this.providers[provider].fetchHourly(place, now)
      const snapshot: ForecastSnapshot = {
        placeKey: placeKey(place),
        provider,
        fetchedAt: now,
        expiresAt: now + FRESH_FOR,
        hours,
      }
      this.repo.write(snapshot)
      this.networkFailures = 0
      this.lastError = null
      return { snapshot, fresh: true, error: null, retryAt: null }
    } catch (e) {
      this.fail(e, now)
      return {
        snapshot: cached,
        fresh: false,
        error: this.lastError,
        retryAt: this.retryAt || null,
      }
    }
  }

  private fail(e: unknown, now: number) {
    if (e instanceof HttpError && (e.status === 429 || e.status >= 500)) {
      this.lastError = 'server'
      this.retryAt = now + Math.max(SERVER_BACKOFF, e.retryAfterMs ?? 0)
    } else if (e instanceof TypeError) {
      // fetch rejects with TypeError when the network is unreachable.
      this.lastError = 'network'
      this.networkFailures++
      const delay = NETWORK_BACKOFF_MIN * 2 ** (this.networkFailures - 1)
      this.retryAt = now + Math.min(NETWORK_BACKOFF_MAX, delay)
    } else {
      this.lastError = 'failed'
      this.retryAt = 0
    }
  }
}
