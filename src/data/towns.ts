import { z } from 'zod/mini'
import type { Place } from './model'

const fileSchema = z.object({
  timezones: z.array(z.string()),
  places: z.array(
    z.tuple([z.string(), z.string(), z.string(), z.number(), z.number(), z.number()]),
  ),
})

interface Entry {
  place: Place
  /** Folded name and alternate names. */
  keys: string[]
}

export type PlaceIndex = Entry[]

/** Lowercase, without diacritics; ß becomes ss. */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').trim()

/** Parses public/places.json; entries stay in population order. */
export function parsePlaces(json: unknown): PlaceIndex {
  const { timezones, places } = fileSchema.parse(json)
  return places.map(([name, alternates, country, lat, lon, tz]) => ({
    place: { name, country, lat, lon, timezone: timezones[tz] },
    keys: [name, ...(alternates ? alternates.split('|') : [])].map(fold),
  }))
}

/** Places whose name starts with the query first, then those containing it; each by population. */
export function searchPlaces(index: PlaceIndex, query: string, limit = 10): Place[] {
  const q = fold(query)
  if (!q) return []
  const prefix: Place[] = []
  const inner: Place[] = []
  for (const { place, keys } of index) {
    if (keys.some((k) => k.startsWith(q))) prefix.push(place)
    else if (inner.length < limit && keys.some((k) => k.includes(q))) inner.push(place)
    if (prefix.length >= limit) break
  }
  return [...prefix, ...inner].slice(0, limit)
}

export async function loadPlaces(fetchFn: (url: string) => Promise<Response>, url: string) {
  const response = await fetchFn(url)
  if (!response.ok) throw new Error(`places: HTTP ${response.status}`)
  return parsePlaces(await response.json())
}
