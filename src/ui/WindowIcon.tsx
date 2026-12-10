import type { Verdict } from '../domain/verdict'

/** Casement window: right sash swung open, tilted at the top, or closed. */
export function WindowIcon({ verdict, class: className }: { verdict: Verdict; class?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      class={className}
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linejoin="round"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <rect x="6" y="5" width="52" height="54" rx="1.5" />
      <rect x="10" y="9" width="20" height="46" />
      <path d="M26 30v6" />
      {verdict === 'keepShut' && (
        <>
          <rect x="34" y="9" width="20" height="46" />
          <path d="M38 30v6" />
        </>
      )}
      {verdict === 'short' && (
        <>
          <path d="M37 15h14l3 40H34z" />
          <path d="M34 9l3 6M54 9l-3 6" stroke-width="1.5" />
          <path d="M38 32v6" />
        </>
      )}
      {verdict === 'open' && (
        <>
          <path d="M34 9l14 6v46l-14-6z" />
          <path d="M44 33v6" />
        </>
      )}
    </svg>
  )
}
