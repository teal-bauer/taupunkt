import { describe, expect, it } from 'vitest'
import { applyImport, exportData, ImportError, parseImport } from './backup'
import type { LogEntry, Room } from './model'
import { createRepositories } from './storage'
import { memoryStore } from './testing'

const room: Room = {
  id: 'r1',
  name: 'Schlafzimmer',
  area: 14,
  height: 2.5,
  wallClass: 'standard',
  measuredSurfaceT: null,
  calibration: 1,
  lastMeasurement: { time: 1, indoor: { t: 19, rh: 62 } },
}
const entry: LogEntry = {
  kind: 'airing',
  id: 'a1',
  time: 2,
  roomId: 'r1',
  indoor: { t: 19, rh: 62 },
  outdoor: { t: 4, rh: 85 },
  verdict: 'open',
  plannedMinutes: 5,
  actualMinutes: 5,
  litres: 0.05,
}

function filled() {
  const repos = createRepositories(memoryStore())
  repos.settings.write({ ...repos.settings.read().value, theme: 'dark' })
  repos.rooms.write([room])
  repos.log.write([entry])
  return repos
}

describe('export and import', () => {
  it('round-trips settings, rooms and log into fresh storage', () => {
    const source = filled()
    const text = exportData(source, Date.UTC(2026, 11, 10))
    expect(JSON.parse(text)).toMatchObject({
      format: 'taupunkt-export',
      exportedAt: '2026-12-10T00:00:00.000Z',
      rooms: { schemaVersion: 1 },
    })

    const target = createRepositories(memoryStore())
    applyImport(target, parseImport(target, text))
    expect(target.settings.read().value.theme).toBe('dark')
    expect(target.rooms.read().value).toEqual([room])
    expect(target.log.read().value).toEqual([entry])
  })

  it.each([
    ['notJson', 'nope'],
    ['wrongFormat', '{"format":"other"}'],
    ['wrongFormat', 'null'],
    ['invalid', JSON.stringify({ format: 'taupunkt-export', settings: {}, rooms: {}, log: {} })],
  ])('rejects %s input without writing', (reason, text) => {
    const repos = filled()
    expect(() => parseImport(repos, text)).toThrow(ImportError)
    try {
      parseImport(repos, text)
    } catch (e) {
      expect((e as ImportError).reason).toBe(reason)
    }
    expect(repos.rooms.read().value).toEqual([room])
  })
})
