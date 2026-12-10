import type { ComponentChildren } from 'preact'
import type { NightRisk } from '../domain/plan'
import type { WallResult } from '../domain/wall'
import { clock, temperature } from './format'
import { locale, settings, t } from './state'

export function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="space-y-3">
      <h2 class="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function WallWarning({ wall }: { wall: WallResult }) {
  if (wall.condensation) return <p class="text-warn font-medium">{t('wall.condensation')}</p>
  if (wall.mould) return <p class="text-warn font-medium">{t('wall.mould')}</p>
  return <p class="text-mute">{t('wall.ok')}</p>
}

export function NightRiskCard({ risk }: { risk: NightRisk }) {
  const unit = settings.value.temperatureUnit
  const fmtT = (c: number) => temperature(locale.value, c, unit)
  return (
    <Section title={t('night.title')}>
      <p>
        {t('night.body', {
          time: clock(locale.value, risk.hour.time, settings.value.place?.timezone),
          t: fmtT(risk.hour.outdoor.t),
          ts: fmtT(risk.wall.surfaceT),
          rh: Math.round(risk.wall.surfaceRh),
        })}
      </p>
      <WallWarning wall={risk.wall} />
    </Section>
  )
}
