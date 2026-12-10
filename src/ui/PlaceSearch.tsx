import { useEffect, useState } from 'preact/hooks'
import type { Place } from '../data/model'
import { loadPlaces, searchPlaces, type PlaceIndex } from '../data/towns'
import { choosePlace, t } from './state'

let placesPromise: Promise<PlaceIndex> | null = null
const getPlaces = () => {
  placesPromise ??= loadPlaces((url) => fetch(url), `${import.meta.env.BASE_URL}places.json`).catch(
    (e: unknown) => {
      placesPromise = null
      throw e
    },
  )
  return placesPromise
}

export function PlaceSearch({ onDone }: { onDone?: () => void }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<PlaceIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locationFailed, setLocationFailed] = useState(false)

  useEffect(() => {
    getPlaces().then(setIndex, () => setFailed(true))
  }, [])

  const pick = (place: Place) => {
    choosePlace(place)
    onDone?.()
  }

  const locate = () => {
    setLocating(true)
    setLocationFailed(false)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        pick({
          name: t('place.myLocation'),
          country: '',
          lat: coords.latitude,
          lon: coords.longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        })
      },
      () => {
        setLocating(false)
        setLocationFailed(true)
      },
      { maximumAge: 600_000, timeout: 15_000 },
    )
  }

  const results = index && query.trim() ? searchPlaces(index, query) : []

  return (
    <div class="space-y-3">
      <label class="block">
        <span class="label mb-1">{t('place.searchLabel')}</span>
        <input
          type="search"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
          placeholder={t('place.searchPlaceholder')}
          autoComplete="off"
          class="field field-reading w-full"
        />
      </label>
      {failed && <p class="note tone-warn">{t('place.loadFailed')}</p>}
      {results.length > 0 && (
        <ul class="divide-line border-rule bg-sheet rounded-sheet divide-y border">
          {results.map((p) => (
            <li key={`${p.name}${p.lat}${p.lon}`}>
              <button
                type="button"
                onClick={() => pick(p)}
                class="hover:bg-paper flex min-h-11 w-full items-baseline justify-between gap-3 px-3 py-2.5 text-left"
              >
                <span>{p.name}</span>
                <span class="label">{p.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {index && query.trim() && results.length === 0 && (
        <p class="text-mute">{t('place.noResults')}</p>
      )}
      <div class="flex flex-wrap gap-2">
        {'geolocation' in navigator && (
          <button type="button" class="button-quiet" onClick={locate} disabled={locating}>
            {locating ? t('place.locating') : t('place.useLocation')}
          </button>
        )}
        {onDone && (
          <button type="button" class="button-quiet" onClick={onDone}>
            {t('place.cancel')}
          </button>
        )}
      </div>
      {locationFailed && <p class="note tone-warn">{t('place.locationFailed')}</p>}
    </div>
  )
}
