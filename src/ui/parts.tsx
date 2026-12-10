import type { ComponentChildren } from 'preact'
import type { NightRisk } from '../domain/plan'
import { MOULD_RH, type WallResult } from '../domain/wall'
import { clock, splitReading, splitUnits, temperature } from './format'
import { locale, settings, t } from './state'

export const VERDICT_TONE = {
  open: 'tone-open',
  short: 'tone-short',
  keepShut: 'tone-shut',
} as const

export function Section({
  title,
  children,
  class: className,
}: {
  title: string
  children: ComponentChildren
  class?: string
}) {
  return (
    <section class={`section ${className ?? ''}`}>
      <h2 class="section-title">{title}</h2>
      {children}
    </section>
  )
}

/** Label text for small capitals, with units and abbreviations kept in their own case. */
export function caps(text: string) {
  return splitUnits(text).map((part, i) =>
    i % 2 ? (
      <span key={i} class="unit-case">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** A formatted value such as "20,5 °C": the number in ink, the unit after it a step lighter. */
export function Reading({ value, class: className }: { value: string; class?: string }) {
  const m = splitReading(value)
  return (
    <span class={`reading ${className ?? ''}`}>
      {m ? (
        <>
          {m[0]}
          {m[1]}
          <span class="unit">{m[2]}</span>
        </>
      ) : (
        value
      )}
    </span>
  )
}

export function WallWarning({ wall }: { wall: WallResult }) {
  if (wall.condensation) return <p class="note tone-warn">{t('wall.condensation')}</p>
  if (wall.mould) return <p class="note tone-warn">{t('wall.mould')}</p>
  return <p class="text-mute">{t('wall.ok')}</p>
}

/** Where the surface humidity sits between dry, the mould limit and condensation. */
export function SurfaceScale({ rh }: { rh: number }) {
  const at = Math.min(100, Math.max(0, rh))
  return (
    <div aria-hidden="true" class="reading text-mute pt-1 text-xs">
      <div class="scale" style={{ '--mould': `${MOULD_RH}%` }}>
        <span class="scale-mark" style={{ left: `${at}%` }} />
      </div>
      <div class="relative mt-1.5 h-4">
        <span class="absolute left-0">0</span>
        <span class="absolute -translate-x-1/2" style={{ left: `${MOULD_RH}%` }}>
          {MOULD_RH}
        </span>
        <span class="absolute right-0">100 %</span>
      </div>
    </div>
  )
}

export function WallCard({
  title,
  children,
  wall,
}: {
  title: string
  children: ComponentChildren
  wall: WallResult
}) {
  return (
    <Section title={title}>
      <p>{children}</p>
      <SurfaceScale rh={wall.surfaceRh} />
      <WallWarning wall={wall} />
    </Section>
  )
}

export function NightRiskCard({ risk }: { risk: NightRisk }) {
  const unit = settings.value.temperatureUnit
  const fmtT = (c: number) => temperature(locale.value, c, unit)
  return (
    <WallCard title={t('night.title')} wall={risk.wall}>
      {t('night.body', {
        time: clock(locale.value, risk.hour.time, settings.value.place?.timezone),
        t: fmtT(risk.hour.outdoor.t),
        ts: fmtT(risk.wall.surfaceT),
        rh: Math.round(risk.wall.surfaceRh),
      })}
    </WallCard>
  )
}
