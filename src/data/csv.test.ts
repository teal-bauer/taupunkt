import { describe, expect, it } from 'vitest'
import { csvField, logToCsv } from './csv'
import type { LogEntry, Room } from './model'

const room: Room = {
  id: 'r1',
  name: 'Bad, oben',
  area: 6,
  height: 2.5,
  wallClass: 'standard',
  measuredSurfaceT: null,
  calibration: 1,
  lastMeasurement: null,
}

describe('csvField', () => {
  it('quotes only when needed and doubles quotes', () => {
    expect(csvField('plain')).toBe('plain')
    expect(csvField('a,b')).toBe('"a,b"')
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField('two\nlines')).toBe('"two\nlines"')
    expect(csvField(1.5)).toBe('1.5')
    expect(csvField(undefined)).toBe('')
  })
})

describe('logToCsv', () => {
  it('writes a header and one row per entry, oldest first', () => {
    const entries: LogEntry[] = [
      {
        kind: 'airing',
        id: 'a',
        time: Date.UTC(2026, 11, 10, 12),
        roomId: 'r1',
        indoor: { t: 21, rh: 65 },
        outdoor: { t: 3, rh: 80 },
        verdict: 'open',
        plannedMinutes: 5,
        actualMinutes: 4,
        litres: 0.12345,
      },
      {
        kind: 'measurement',
        id: 'm',
        time: Date.UTC(2026, 11, 10, 11),
        roomId: 'gone',
        indoor: { t: 20.5, rh: 70 },
      },
    ]
    expect(logToCsv(entries, [room]).split('\r\n')).toEqual([
      'time,room,type,indoor_t_c,indoor_rh,outdoor_t_c,outdoor_rh,verdict,planned_min,actual_min,liters',
      '2026-12-10T11:00:00.000Z,gone,measurement,20.5,70,,,,,,',
      '2026-12-10T12:00:00.000Z,"Bad, oben",airing,21,65,3,80,open,5,4,0.123',
      '',
    ])
  })
})
