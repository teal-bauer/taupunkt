import type { Verdict } from '../domain/verdict'

/** Casement window on its sill: right sash swung open, tilted at the top, or closed. */
export function WindowIcon({ verdict, class: className }: { verdict: Verdict; class?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      class={className}
      fill="none"
      stroke="currentColor"
      stroke-width="2.25"
      stroke-linejoin="round"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <rect x="6" y="4" width="52" height="52" rx="1.5" />
      <path d="M2.5 60h59" />
      <rect x="10" y="8" width="20" height="44" />
      <path d="M26 28v6" />
      {verdict === 'keepShut' && (
        <>
          <rect x="34" y="8" width="20" height="44" />
          <path d="M38 28v6" />
        </>
      )}
      {verdict === 'short' && (
        <>
          <path d="M37 14h14l3 38H34z" />
          <path d="M34 8l3 6M54 8l-3 6" stroke-width="1.25" />
          <path d="M38 30v6" />
        </>
      )}
      {verdict === 'open' && (
        <>
          <path d="M34 8l14 6v43l-14-5z" />
          <path d="M44 31v6" />
        </>
      )}
    </svg>
  )
}

/** Eight-toothed wheel drawn as one outline, the same pen as the window. */
const GEAR = (() => {
  const teeth = 8
  const pts: string[] = []
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * 2 * Math.PI
    const step = (2 * Math.PI) / teeth
    for (const [r, da] of [
      [7.4, -0.3],
      [10, -0.17],
      [10, 0.17],
      [7.4, 0.3],
    ] as const) {
      const x = 12 + r * Math.sin(a + da * step * 1.6)
      const y = 12 - r * Math.cos(a + da * step * 1.6)
      pts.push(`${x.toFixed(2)},${y.toFixed(2)}`)
    }
  }
  return `M${pts.join('L')}Z`
})()

export function GearIcon({ class: className }: { class?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      class={className}
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={GEAR} />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
