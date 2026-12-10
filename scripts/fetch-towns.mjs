#!/usr/bin/env node
// Builds public/places.json from GeoNames (CC BY 4.0). Downloads are pinned by SHA-256; GeoNames
// regenerates its dumps daily, so refreshing the data means reviewing the new files and updating
// the pins below. Downloads are cached in .cache/geonames/.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { inflateRawSync } from 'node:zlib'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CACHE = join(ROOT, '.cache/geonames')
const OUT = join(ROOT, 'public/places.json')
const DUMP = 'https://download.geonames.org/export/dump'

/** Countries whose places are all kept and get German/English alternate names. */
export const HOME_COUNTRIES = ['DE', 'AT', 'CH', 'LI', 'LU']
/** Places elsewhere are kept from this population on. */
export const MIN_POPULATION_ABROAD = 50_000

const SOURCES = [
  {
    file: 'cities15000.zip',
    entry: 'cities15000.txt',
    url: `${DUMP}/cities15000.zip`,
    sha256: '1e80c227be906544d68d023afb6066979ba114dd436b50d5683c790d0ddef93d',
  },
  ...Object.entries({
    DE: '99ef2d5fb566e3b47dedc0d90878628390dc41bd9492fa08ab69d4892a117b68',
    AT: '0bec3abb8fea4a079fddcb5cdc679d227fc364a8b35fc7d6744e544fce9bc52b',
    CH: 'c8b3f3f210060262265435ccb9cb5926a79088e58fc525843a07739946eaf7fb',
    LI: 'd2c9c91652b7ed834259419c1e79ff05cfebb2917190f02c8db9c4c250673e06',
    LU: '699fc111a1bb107fdc0d743747d351706ef4e7d12ac90c19b6269c0e1c84cca8',
  }).map(([country, sha256]) => ({
    file: `alternatenames-${country}.zip`,
    entry: `${country}.txt`,
    url: `${DUMP}/alternatenames/${country}.zip`,
    sha256,
  })),
]

/** Extracts one file from a zip archive (stored or deflated entries). */
export function unzipEntry(zip, name) {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (eocd < 0) throw new Error('not a zip archive')
  const count = zip.readUInt16LE(eocd + 10)
  let p = zip.readUInt32LE(eocd + 16)
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(p + 10)
    const size = zip.readUInt32LE(p + 20)
    const nameLen = zip.readUInt16LE(p + 28)
    const extraLen = zip.readUInt16LE(p + 30)
    const commentLen = zip.readUInt16LE(p + 32)
    const local = zip.readUInt32LE(p + 42)
    if (zip.toString('utf8', p + 46, p + 46 + nameLen) === name) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      const data = zip.subarray(start, start + size)
      if (method === 0) return data
      if (method === 8) return inflateRawSync(data)
      throw new Error(`unsupported zip compression method ${method}`)
    }
    p += 46 + nameLen + extraLen + commentLen
  }
  throw new Error(`${name} not found in archive`)
}

async function load({ file, url, sha256, entry }) {
  const path = join(CACHE, file)
  if (!existsSync(path)) {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
    writeFileSync(path, Buffer.from(await response.arrayBuffer()))
  }
  const zip = readFileSync(path)
  const actual = createHash('sha256').update(zip).digest('hex')
  if (actual !== sha256) {
    throw new Error(
      `${file}: SHA-256 ${actual} does not match the pinned ${sha256}. GeoNames has published a ` +
        `new dump; review it, then update the pin in scripts/fetch-towns.mjs.`,
    )
  }
  return unzipEntry(zip, entry).toString('utf8')
}

const rows = (text) =>
  text
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'))

/**
 * Builds the place list from the GeoNames cities table (tab-separated, geoname columns) and the
 * alternate-names tables of the home countries. Places are sorted by population, descending.
 */
export function buildPlaces(citiesText, alternateTexts) {
  const cities = rows(citiesText)
    .map((c) => ({
      id: c[0],
      name: c[1],
      lat: Number(c[4]),
      lon: Number(c[5]),
      country: c[8],
      population: Number(c[14]),
      timezone: c[17],
    }))
    .filter((c) => HOME_COUNTRIES.includes(c.country) || c.population >= MIN_POPULATION_ABROAD)
    .sort((a, b) => b.population - a.population || a.name.localeCompare(b.name))

  const home = new Map(
    cities.filter((c) => HOME_COUNTRIES.includes(c.country)).map((c) => [c.id, c]),
  )
  const alternates = new Map()
  for (const text of alternateTexts) {
    // alternateNameId, geonameid, isolanguage, name, isPreferred, isShort, isColloquial, isHistoric
    for (const [, id, lang, name, , , colloquial, historic] of rows(text)) {
      const city = home.get(id)
      if (!city || (lang !== 'de' && lang !== 'en') || colloquial === '1' || historic === '1')
        continue
      if (name === city.name) continue
      if (!alternates.has(id)) alternates.set(id, new Set())
      alternates.get(id).add(name)
    }
  }

  const timezones = [...new Set(cities.map((c) => c.timezone))].sort()
  const tzIndex = new Map(timezones.map((tz, i) => [tz, i]))
  return {
    source: 'GeoNames (geonames.org), CC BY 4.0',
    timezones,
    // [name, alternate names joined by "|", country, lat, lon, time zone index]
    places: cities.map((c) => [
      c.name,
      [...(alternates.get(c.id) ?? [])].join('|'),
      c.country,
      Math.round(c.lat * 1e4) / 1e4,
      Math.round(c.lon * 1e4) / 1e4,
      tzIndex.get(c.timezone),
    ]),
  }
}

async function main() {
  mkdirSync(CACHE, { recursive: true })
  const [cities, ...alternates] = await Promise.all(SOURCES.map(load))
  const data = buildPlaces(cities, alternates)
  writeFileSync(OUT, JSON.stringify(data))
  console.log(`places: ${data.places.length} places written to public/places.json`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
