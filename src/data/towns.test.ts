import { describe, expect, it, vi } from 'vitest'
import { fold, loadPlaces, parsePlaces, searchPlaces } from './towns'

const file = {
  source: 'test',
  timezones: ['Europe/Berlin', 'Europe/Vienna'],
  places: [
    ['Vienna', 'Wien', 'AT', 48.2085, 16.3721, 1],
    ['Munich', 'Muenchen|München', 'DE', 48.1374, 11.5755, 0],
    ['Köln', 'Cologne', 'DE', 50.9333, 6.95, 0],
    ['Mönchengladbach', '', 'DE', 51.1805, 6.4428, 0],
    ['Gießen', '', 'DE', 50.5873, 8.675, 0],
    ['Bad Münder', '', 'DE', 52.1957, 9.4642, 0],
  ],
}
const index = parsePlaces(file)
const names = (q: string, limit?: number) => searchPlaces(index, q, limit).map((p) => p.name)

describe('fold', () => {
  it('removes diacritics, lowercases and expands ß', () => {
    expect(fold(' Gießen-Süd ')).toBe('giessen-sud')
  })
})

describe('searchPlaces', () => {
  it('matches names and alternate names, ignoring case and diacritics', () => {
    expect(names('wien')).toEqual(['Vienna'])
    expect(names('münchen')).toEqual(['Munich'])
    expect(names('KOLN')).toEqual(['Köln'])
    expect(names('giessen')).toEqual(['Gießen'])
  })

  it('ranks prefix matches before substring matches, each in population order', () => {
    expect(names('mun')).toEqual(['Munich', 'Bad Münder'])
    expect(names('en')).toEqual(['Vienna', 'Munich', 'Mönchengladbach', 'Gießen'])
  })

  it('respects the limit and ignores empty queries', () => {
    expect(names('m', 1)).toEqual(['Munich'])
    expect(names('  ')).toEqual([])
  })

  it('carries coordinates and time zone', () => {
    expect(searchPlaces(index, 'wien')[0]).toEqual({
      name: 'Vienna',
      country: 'AT',
      lat: 48.2085,
      lon: 16.3721,
      timezone: 'Europe/Vienna',
    })
  })
})

describe('loadPlaces', () => {
  it('fetches and parses the place file', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(file)))
    expect(await loadPlaces(fetchFn, 'places.json')).toHaveLength(6)
  })

  it('fails on HTTP errors', async () => {
    const fetchFn = vi.fn(async () => new Response('', { status: 404 }))
    await expect(loadPlaces(fetchFn, 'places.json')).rejects.toThrow('HTTP 404')
  })
})
