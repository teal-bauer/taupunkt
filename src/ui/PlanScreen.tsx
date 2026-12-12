import { buildPlan, type Plan } from '../domain/plan'
import { clock, number, temperature } from './format'
import { caps, NightRiskCard, Reading, VERDICT_TONE } from './parts'
import { Marker, PlanChart } from './PlanChart'
import { activeRoom, forecast, locale, now, settings, t } from './state'

export function PlanScreen() {
  const room = activeRoom.value
  const indoor = room?.lastMeasurement?.indoor
  const hours = forecast.value?.snapshot?.hours
  if (!room || !indoor || !hours || hours.length === 0) {
    return (
      <section class="space-y-4">
        <h2 class="screen-title">{t('plan.title')}</h2>
        <div class="empty">
          <p>{t('plan.needsData')}</p>
          <a href="#now" class="button">
            {t('plan.toNow')}
          </a>
        </div>
      </section>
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

  const tone = plan.best ? VERDICT_TONE[plan.best.result.verdict] : 'tone-shut'

  return (
    <>
      <section class="plan space-y-4">
        <h2 class="screen-title">{t('plan.title')}</h2>
        {plan.best ? (
          <div class={`readout ${tone} space-y-2`}>
            {plan.best.result.verdict === 'open' && settings.value.design !== 'paper' && (
              <span class="design-art" aria-hidden="true" />
            )}
            <p class="label">{t('plan.bestLabel')}</p>
            <p class="flex flex-wrap items-baseline gap-x-3">
              <span class="reading text-display text-tone font-semibold">
                {clock(loc, plan.best.time, tz)}
              </span>{' '}
              <span class="text-title font-semibold">
                {t(`plan.verdict.${plan.best.result.verdict}`)},{' '}
                <span class="reading">{t('verdict.minutes', { n: plan.best.minutes })}</span>
              </span>
            </p>
            <p class="reading">
              {t('air.difference', { d: number(loc, plan.best.result.deltaRho) })}
            </p>
            {plan.alsoGood.length > 0 && (
              <p class="text-mute reading">
                {t('plan.alsoGood', {
                  times: plan.alsoGood.map((h) => clock(loc, h.time, tz)).join(', '),
                })}
              </p>
            )}
          </div>
        ) : (
          <p class="readout tone-shut">{t('plan.noneGood')}</p>
        )}
        <PlanChart plan={plan} />
      </section>
      {plan.nightRisk && <NightRiskCard risk={plan.nightRisk} />}
      <details class="section group">
        <summary class="section-title flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          {t('plan.tableTitle')}
          <svg
            viewBox="0 0 12 8"
            class="text-mute h-2 w-3 shrink-0 group-open:rotate-180 motion-safe:transition-transform"
            aria-hidden="true"
          >
            <path
              d="M1 1.5l5 5 5-5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </summary>
        <div class="overflow-x-auto">
          <HourTable plan={plan} tz={tz} />
        </div>
      </details>
    </>
  )
}

function HourTable({ plan, tz }: { plan: Plan; tz?: string }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const also = new Set(plan.alsoGood)
  return (
    <table class="data-table data-table-compact text-sm">
      <thead>
        <tr>
          <th scope="col">{t('plan.colTime')}</th>
          <th scope="col" class="num">
            {t('air.outdoor')}
          </th>
          <th scope="col" class="num">
            {caps(t('plan.colDelta'))}
          </th>
          <th scope="col" class="num">
            {t('plan.colRain')}
          </th>
          <th scope="col">{t('plan.colAdvice')}</th>
        </tr>
      </thead>
      <tbody>
        {plan.hours.map((h) => {
          const mark = h === plan.best ? 'best' : also.has(h) ? 'also' : null
          return (
            <tr key={h.time} class={mark ? 'bg-sheet' : h.daytime ? undefined : 'text-mute'}>
              <th scope="row" class="whitespace-nowrap">
                {clock(loc, h.time, tz)}
                {mark && (
                  <>
                    <Marker
                      filled={mark === 'best'}
                      class="ml-1.5 inline-block w-2.5 align-baseline"
                    />
                    <span class="sr-only">
                      {' '}
                      {t(mark === 'best' ? 'plan.legendBest' : 'plan.legendAlsoGood')}
                    </span>
                  </>
                )}
              </th>
              <td class="num">
                <Reading value={temperature(loc, h.outdoor.t, unit)} />,{' '}
                <Reading value={`${Math.round(h.outdoor.rh)} %`} />
              </td>
              <td class="num">{number(loc, h.result.deltaRho)}</td>
              <td class="num">
                <Reading value={`${Math.round(h.precipitationProbability ?? 0)} %`} />
              </td>
              <td class={mark ? 'font-semibold' : undefined}>
                {t(`plan.verdict.${h.result.verdict}`)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
