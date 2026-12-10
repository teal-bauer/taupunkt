import type { Locale } from '../i18n'

export type TemperatureUnit = 'C' | 'F'

export const toUnit = (celsius: number, unit: TemperatureUnit) =>
  unit === 'F' ? (celsius * 9) / 5 + 32 : celsius
export const fromUnit = (value: number, unit: TemperatureUnit) =>
  unit === 'F' ? ((value - 32) * 5) / 9 : value

export function number(locale: Locale, value: number, digits = 1): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export const temperature = (locale: Locale, celsius: number, unit: TemperatureUnit) =>
  `${number(locale, toUnit(celsius, unit))} °${unit}`

export function clock(locale: Locale, time: number, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone }).format(
    time,
  )
}

/** Day and time, for data that may be older than today. */
export function dateTime(locale: Locale, time: number, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(time)
}

/** Date and time, e.g. for log entries. */
export function stamp(locale: Locale, time: number, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(time)
}

/** YYYY-MM-DD in local time, for file names. */
export const isoDay = (time: number) => {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const UNIT_TOKEN = /(°[CF]|g\/m³|m[²³]|hPa|%|\(m\)|JSON|CSV|PDF)/

/** Splits label text around units and abbreviations; odd indexes hold the units. */
export const splitUnits = (text: string) => text.split(UNIT_TOKEN)

/** Splits a formatted reading such as "20,5 °C" into number, separator and unit. */
export function splitReading(value: string): [string, string, string] | null {
  const m = /^(.*\d)(\s?)(°[CF]|%|g\/m³|hPa|l)$/.exec(value)
  return m ? [m[1] ?? '', m[2] ?? '', m[3] ?? ''] : null
}
