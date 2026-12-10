import { buildPlan, type PlanHour } from '../domain/plan'
import { clock, number, temperature } from './format'
import { NightRiskCard, Section } from './parts'
import { PlanChart } from './PlanChart'
import { activeRoom, forecast, locale, now, settings, t } from './state'

export function PlanScreen() {
  const room = activeRoom.value
  const indoor = room?.lastMeasurement?.indoor
  const hours = forecast.value?.snapshot?.hours
  if (!room || !indoor || !hours || hours.length === 0) {
    return (
      <Section title={t('plan.title')}>
        <p>{t('plan.needsData')}</p>
        <a href="#now" class="button inline-block">
          {t('plan.toNow')}
        </a>
      </Section>
    )
  }

  const plan = buildPlan({
    now: now.value,
    indoor,
    wall: { wallClass: room.wallClass, measuredSurfaceT: room.measuredSurfaceT ?? undefined },
    forecast: hours,
  })
  const tz = settings.value.place?.timezone
  const loc = locale.value

  return (
    <>
      <Section title={t('plan.title')}>
        {plan.best ? (
          <div class="verdict-panel space-y-2">
            <p class="text-mute text-sm">{t('plan.bestLabel')}</p>
            <p class="text-2xl font-bold tracking-tight">
              {clock(loc, plan.best.time, tz)}{' '}
              <span class="text-mute text-lg font-semibold">
                {t(`plan.verdict.${plan.best.result.verdict}`)},{' '}
                {t('verdict.minutes', { n: plan.best.minutes })}
              </span>
            </p>
            <p>{t('air.difference', { d: number(loc, plan.best.result.deltaRho) })}</p>
            {plan.alsoGood.length > 0 && (
              <p class="text-mute">
                {t('plan.alsoGood', {
                  times: plan.alsoGood.map((h) => clock(loc, h.time, tz)).join(', '),
                })}
              </p>
            )}
          </div>
        ) : (
          <p class="verdict-panel">{t('plan.noneGood')}</p>
        )}
        <PlanChart plan={plan} />
      </Section>
      {plan.nightRisk && <NightRiskCard risk={plan.nightRisk} />}
      <details class="space-y-3">
        <summary class="cursor-pointer font-semibold">{t('plan.tableTitle')}</summary>
        <HourTable hours={plan.hours} tz={tz} />
      </details>
    </>
  )
}

function HourTable({ hours, tz }: { hours: PlanHour[]; tz?: string }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  return (
    <table class="w-full text-sm tabular-nums">
      <thead>
        <tr class="text-mute text-left">
          <th scope="col" class="py-1 font-normal">
            {t('plan.colTime')}
          </th>
          <th scope="col" class="py-1 text-right font-normal">
            {t('air.outdoor')}
          </th>
          <th scope="col" class="py-1 text-right font-normal">
            {t('plan.colDelta')}
          </th>
          <th scope="col" class="py-1 text-right font-normal">
            {t('plan.colRain')}
          </th>
          <th scope="col" class="py-1 pl-2 text-left font-normal">
            {t('plan.colAdvice')}
          </th>
        </tr>
      </thead>
      <tbody class="divide-line divide-y">
        {hours.map((h) => (
          <tr key={h.time}>
            <th scope="row" class="py-1.5 text-left font-normal">
              {clock(loc, h.time, tz)}
            </th>
            <td class="py-1.5 text-right">
              {temperature(loc, h.outdoor.t, unit)}, {Math.round(h.outdoor.rh)} %
            </td>
            <td class="py-1.5 text-right">{number(loc, h.result.deltaRho)}</td>
            <td class="py-1.5 text-right">{Math.round(h.precipitationProbability ?? 0)} %</td>
            <td class="py-1.5 pl-2">{t(`plan.verdict.${h.result.verdict}`)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
