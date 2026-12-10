import { z } from 'zod/mini'
import type { ForecastHour } from '../../domain/plan'
import { relativeHumidityFromDewPoint } from '../../domain/psychro'
import {
  getJson,
  localHour,
  ResponseFormatError,
  round2,
  type Fetch,
  type WeatherProvider,
} from './provider'

const HOUR = 3_600_000
const value = z.optional(z.nullable(z.number()))
const responseSchema = z.object({
  weather: z.array(
    z.object({
      timestamp: z.string(),
      temperature: value,
      relative_humidity: value,
      dew_point: value,
      precipitation_probability: value,
    }),
  ),
})

export const BRIGHT_SKY_URL = 'https://api.brightsky.dev/weather'

/** DWD data via Bright Sky. Forecast hours often lack relative humidity; it is derived from the dew point. */
export function brightSky(fetchFn: Fetch): WeatherProvider {
  return {
    id: 'brightSky',
    async fetchHourly(place, now) {
      const params = new URLSearchParams({
        lat: String(round2(place.lat)),
        lon: String(round2(place.lon)),
        date: new Date(now - HOUR).toISOString(),
        last_date: new Date(now + 25 * HOUR).toISOString(),
      })
      const parsed = responseSchema.safeParse(
        await getJson(fetchFn, `${BRIGHT_SKY_URL}?${params}`, now),
      )
      if (!parsed.success) throw new ResponseFormatError('brightSky')
      return parsed.data.weather.flatMap((w): ForecastHour[] => {
        const time = Date.parse(w.timestamp)
        const t = w.temperature
        if (t == null || Number.isNaN(time)) return []
        const rh =
          w.relative_humidity ??
          (w.dew_point == null ? null : relativeHumidityFromDewPoint(t, w.dew_point))
        if (rh == null) return []
        return [
          {
            time,
            localHour: localHour(time, place.timezone),
            outdoor: { t, rh },
            precipitationProbability: w.precipitation_probability ?? undefined,
          },
        ]
      })
    },
  }
}
