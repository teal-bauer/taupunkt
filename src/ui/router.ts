import { signal } from '@preact/signals'

export const SCREENS = ['now', 'plan', 'log', 'calculator'] as const
export type Screen = (typeof SCREENS)[number]

const parse = (hash: string): Screen => SCREENS.find((s) => `#${s}` === hash) ?? 'now'

export const screen = signal<Screen>(parse(window.location.hash))
window.addEventListener('hashchange', () => (screen.value = parse(window.location.hash)))
