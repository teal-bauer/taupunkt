import { z } from 'zod/mini'
import type { ForecastHour } from '../../domain/plan'
import {
  getJson,
  localHour,
  ResponseFormatError,
  round2,
  type Fetch,
  type WeatherProvider,
} from './provider'

const series = z.array(z.nullable(z.number()))
const responseSchema = z.object({
  timezone: z.string(),
  hourly: z.object({
    time: z.array(z.number()),
    temperature_2m: series,
    relative_humidity_2m: series,
    precipitation_probability: z.optional(series),
  }),
})

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'

export function openMeteo(fetchFn: Fetch): WeatherProvider {
  return {
    id: 'openMeteo',
    async fetchHourly(place, now) {
      const params = new URLSearchParams({
        latitude: String(round2(place.lat)),
        longitude: String(round2(place.lon)),
        hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability',
        timezone: 'auto',
        timeformat: 'unixtime',
        past_hours: '1',
        forecast_hours: '25',
      })
      const parsed = responseSchema.safeParse(
        await getJson(fetchFn, `${OPEN_METEO_URL}?${params}`, now),
      )
      if (!parsed.success) throw new ResponseFormatError('openMeteo')
      const { timezone, hourly } = parsed.data
      return hourly.time.flatMap((seconds, i): ForecastHour[] => {
        const t = hourly.temperature_2m[i]
        const rh = hourly.relative_humidity_2m[i]
        if (t == null || rh == null) return []
        const time = seconds * 1000
        return [
          {
            time,
            localHour: localHour(time, timezone),
            outdoor: { t, rh },
            precipitationProbability: hourly.precipitation_probability?.[i] ?? undefined,
          },
        ]
      })
    },
  }
}
