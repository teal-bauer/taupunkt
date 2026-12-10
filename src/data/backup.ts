import type { LogEntry, Room, Settings } from './model'
import { writeLog, type Repositories } from './storage'

export const EXPORT_FORMAT = 'taupunkt-export'

export interface BackupData {
  settings: Settings
  rooms: Room[]
  log: LogEntry[]
}

export class ImportError extends Error {
  constructor(
    readonly reason: 'notJson' | 'wrongFormat' | 'invalid',
    part?: string,
  ) {
    super(part ? `${reason}: ${part}` : reason)
    this.name = 'ImportError'
  }
}

/** One JSON document with settings, rooms and log and their schema versions. */
export function exportData(repos: Repositories, now: number): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      exportedAt: new Date(now).toISOString(),
      settings: repos.settings.encode(repos.settings.read().value),
      rooms: repos.rooms.encode(repos.rooms.read().value),
      log: repos.log.encode(repos.log.read().value),
    },
    null,
    2,
  )
}

/** Validates and migrates an export; throws ImportError. Nothing is written. */
export function parseImport(repos: Repositories, text: string): BackupData {
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    throw new ImportError('notJson')
  }
  if (
    typeof doc !== 'object' ||
    doc === null ||
    !('format' in doc) ||
    doc.format !== EXPORT_FORMAT
  ) {
    throw new ImportError('wrongFormat')
  }
  const parts = doc as Record<string, unknown>
  const decode = <T>(name: string, repo: { decode(env: unknown): T | undefined }): T => {
    const value = repo.decode(parts[name])
    if (value === undefined) throw new ImportError('invalid', name)
    return value
  }
  return {
    settings: decode('settings', repos.settings),
    rooms: decode('rooms', repos.rooms),
    log: decode('log', repos.log),
  }
}

/** Replaces the stored settings, rooms and log. */
export function applyImport(repos: Repositories, data: BackupData): void {
  repos.settings.write(data.settings)
  repos.rooms.write(data.rooms)
  writeLog(repos.log, data.log)
}
