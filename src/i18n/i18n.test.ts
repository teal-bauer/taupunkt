import { describe, expect, it } from 'vitest'
import { de } from './de'
import { en } from './en'
import { resolveLocale, translate } from './index'

describe('translate', () => {
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(translate('de', 'verdict.minutes', { n: 10 })).toBe('10 Minuten')
    expect(translate('en', 'indoor.invalid', { min: '-30 °C' })).toBe(
      'Enter a temperature from -30 °C to {max} and a humidity from 1 to 100 %.',
    )
  })

  it('has the same placeholders in both languages', () => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    for (const key of Object.keys(de) as (keyof typeof de)[]) {
      expect(names(en[key]), key).toEqual(names(de[key]))
    }
  })
})

describe('resolveLocale', () => {
  it('follows the browser unless a language is chosen', () => {
    expect(resolveLocale('system', ['de-AT', 'en'])).toBe('de')
    expect(resolveLocale('system', ['en-GB'])).toBe('en')
    expect(resolveLocale('system', [])).toBe('de')
    expect(resolveLocale('en', ['de-DE'])).toBe('en')
  })
})
