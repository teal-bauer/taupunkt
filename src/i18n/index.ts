import { de } from './de'
import { en } from './en'

export type Locale = 'de' | 'en'
export type MessageKey = keyof typeof de
export type Vars = Record<string, string | number>

const messages: Record<Locale, Record<MessageKey, string>> = { de, en }

/** German for German-speaking browsers, English otherwise, unless the user chose a language. */
export function resolveLocale(preference: 'system' | Locale, languages: readonly string[]): Locale {
  if (preference !== 'system') return preference
  const first = languages[0]?.toLowerCase() ?? 'de'
  return first.startsWith('de') ? 'de' : 'en'
}

/** Message with `{name}` placeholders filled; unknown placeholders stay visible. */
export function translate(locale: Locale, key: MessageKey, vars: Vars = {}): string {
  return messages[locale][key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}
