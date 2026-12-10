import { describe, expect, it } from 'vitest'
import { splitReading, splitUnits } from './format'

describe('splitReading', () => {
  it.each([
    ['20,5 °C', ['20,5', ' ', '°C']],
    ['-3,0 °F', ['-3,0', ' ', '°F']],
    ['62 %', ['62', ' ', '%']],
    ['8,6 g/m³', ['8,6', ' ', 'g/m³']],
    ['14,9 hPa', ['14,9', ' ', 'hPa']],
    ['≈ 0,42 l', ['≈ 0,42', ' ', 'l']],
    ['50%', ['50', '', '%']],
  ])('%s', (value, parts) => expect(splitReading(value)).toEqual(parts))

  it('leaves values without a known unit alone', () => {
    expect(splitReading('2')).toBeNull()
    expect(splitReading('Leipzig')).toBeNull()
    expect(splitReading('5 Minuten')).toBeNull()
  })
})

describe('splitUnits', () => {
  it('puts units at odd indexes', () => {
    expect(splitUnits('Temperatur (°C)')).toEqual(['Temperatur (', '°C', ')'])
    expect(splitUnits('g/m³ trockener')).toEqual(['', 'g/m³', ' trockener'])
    expect(splitUnits('Raumhöhe (m)')).toEqual(['Raumhöhe ', '(m)', ''])
    expect(splitUnits('Grundfläche (m²)')).toEqual(['Grundfläche (', 'm²', ')'])
    expect(splitUnits('Stunden über 60 %')).toEqual(['Stunden über 60 ', '%', ''])
    expect(splitUnits('Sicherung einspielen (JSON)')).toEqual([
      'Sicherung einspielen (',
      'JSON',
      ')',
    ])
  })

  it('does not split inside words', () => {
    expect(splitUnits('Raum')).toEqual(['Raum'])
  })
})
