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
