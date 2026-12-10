import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { buildPlaces, unzipEntry } from './fetch-towns.mjs'

/** Minimal zip writer: stored or deflated entries, central directory, end record. */
function makeZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const { name, data, deflate } of entries) {
    const body = deflate ? deflateRawSync(data) : data
    const nameBuf = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(deflate ? 8 : 0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(deflate ? 8 : 0, 10)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, nameBuf, body)
    centrals.push(central, nameBuf)
    offset += 30 + nameBuf.length + body.length
  }
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}

describe('unzipEntry', () => {
  const zip = makeZip([
    { name: 'readme.txt', data: Buffer.from('hello') },
    { name: 'DE.txt', data: Buffer.from('a\tb\n'.repeat(50)), deflate: true },
  ])

  it('extracts stored and deflated entries by name', () => {
    expect(unzipEntry(zip, 'readme.txt').toString()).toBe('hello')
    expect(unzipEntry(zip, 'DE.txt').toString()).toBe('a\tb\n'.repeat(50))
  })

  it('fails on missing entries and non-zip input', () => {
    expect(() => unzipEntry(zip, 'AT.txt')).toThrow('AT.txt not found')
    expect(() => unzipEntry(Buffer.from('nope'), 'x')).toThrow('not a zip archive')
  })
})

describe('buildPlaces', () => {
  // geonameid, name, asciiname, alternatenames, lat, lon, class, code, country, cc2, admin1-4,
  // population, elevation, dem, timezone, modified
  const city = (id, name, country, population, tz, lat = '48.13743', lon = '11.57549') =>
    [
      id,
      name,
      name,
      'x,y',
      lat,
      lon,
      'P',
      'PPL',
      country,
      '',
      '',
      '',
      '',
      '',
      population,
      '',
      '',
      tz,
      '',
    ].join('\t')
  const cities = [
    city('1', 'Munich', 'DE', '1500000', 'Europe/Berlin'),
    city('2', 'Smallville', 'US', '20000', 'America/Chicago'),
    city('3', 'Bigtown', 'US', '60000', 'America/Chicago'),
    city('4', 'Vaduz', 'LI', '5000', 'Europe/Vaduz'),
  ].join('\n')
  const alternates = [
    ['10', '1', 'de', 'München', '1', '', '', ''],
    ['11', '1', 'en', 'Munich', '', '', '', ''],
    ['12', '1', 'fr', 'Munich-fr', '', '', '', ''],
    ['13', '1', 'de', 'Minga', '', '', '1', ''],
    ['14', '1', 'de', 'Monacum', '', '', '', '1'],
    ['15', '1', '', 'MUC', '', '', '', ''],
    ['16', '1', 'en', 'Muenchen', '', '', '', ''],
    ['17', '3', 'de', 'Grossstadt', '', '', '', ''],
  ]
    .map((r) => r.join('\t'))
    .join('\n')

  it('keeps home countries and large places abroad, sorted by population', () => {
    const { places, timezones } = buildPlaces(cities, [alternates])
    expect(timezones).toEqual(['America/Chicago', 'Europe/Berlin', 'Europe/Vaduz'])
    expect(places).toEqual([
      ['Munich', 'München|Muenchen', 'DE', 48.1374, 11.5755, 1],
      ['Bigtown', '', 'US', 48.1374, 11.5755, 0],
      ['Vaduz', '', 'LI', 48.1374, 11.5755, 2],
    ])
  })
})
