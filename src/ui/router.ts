import { signal } from '@preact/signals'

export const SCREENS = ['now', 'plan', 'log', 'calculator'] as const
export type Screen = (typeof SCREENS)[number] | 'settings'

const parse = (hash: string): Screen =>
  hash === '#settings' ? 'settings' : (SCREENS.find((s) => `#${s}` === hash) ?? 'now')

export const screen = signal<Screen>(parse(window.location.hash))
window.addEventListener('hashchange', () => (screen.value = parse(window.location.hash)))
