import { useState } from 'preact/hooks'
import { SHUT_BELOW } from '../domain/verdict'
import type { Plan, PlanHour } from '../domain/plan'
import { clock, number, temperature } from './format'
import { locale, settings, t } from './state'

const W = 360
const LEFT = 30
const RIGHT = 4
const TOP = 18
const PLOT_BOTTOM = 132
const RAIN_Y = 144
const LABEL_Y = 162
const H = 170

/** The best-hour triangle: filled for the best hour, outlined for the also-good ones. */
export function Marker({ filled, class: className }: { filled: boolean; class?: string }) {
  return (
    <svg viewBox="0 0 10 8" class={className} aria-hidden="true">
      <path
        d="M1 1h8L5 7z"
        class={filled ? 'fill-ink stroke-ink' : 'stroke-ink fill-none'}
        stroke-width="1.2"
        stroke-linejoin="round"
      />
    </svg>
  )
}

const DROP = 'q3.5,4.5 0,8q-3.5,-3.5 0,-8z'

/** Index ranges [from, to) of consecutive night hours, drawn as one band each. */
function nightRuns(hours: PlanHour[]): [number, number][] {
  const runs: [number, number][] = []
  hours.forEach((h, i) => {
    if (h.daytime) return
    const last = runs.at(-1)
    if (last && last[1] === i) last[1] = i + 1
    else runs.push([i, i + 1])
  })
  return runs
}

export function PlanChart({ plan }: { plan: Plan }) {
  // By time: the plan is rebuilt on every render, so hour objects are not stable.
  const [selectedTime, setSelectedTime] = useState<number | null>(null)
  const loc = locale.value
  const tz = settings.value.place?.timezone
  const hours = plan.hours
  const selected = hours.find((h) => h.time === selectedTime) ?? null
  const setSelected = (h: PlanHour | null) => setSelectedTime(h?.time ?? null)
  const deltas = hours.map((h) => h.result.deltaRho)
  const max = Math.max(1.5, ...deltas)
  const min = Math.min(-0.5, ...deltas)
  const y = (v: number) => TOP + ((max - v) / (max - min)) * (PLOT_BOTTOM - TOP)
  const band = (W - LEFT - RIGHT) / Math.max(hours.length, 1)
  const also = new Set(plan.alsoGood)
  const step = max - min > 6 ? 2 : 1
  const ticks: number[] = []
  // `+ 0` turns -0 into 0 so the axis never reads "-0".
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(v + 0)

  return (
    <figure class="space-y-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        class="w-full select-none"
        role="img"
        aria-label={t('plan.chartLabel')}
        // Lowercase: Preact sets SVG attributes verbatim and SVG attribute names are case-sensitive.
        tabindex={0}
        onPointerLeave={() => setSelected(null)}
        onKeyDown={(e) => {
          const i = selected ? hours.indexOf(selected) : -1
          const next = {
            ArrowRight: i + 1,
            ArrowLeft: i < 0 ? hours.length - 1 : i - 1,
            Home: 0,
            End: hours.length - 1,
          }[e.key]
          const hour = next === undefined ? undefined : hours[next]
          if (!hour) return
          e.preventDefault()
          setSelected(hour)
        }}
      >
        {nightRuns(hours).map(([from, to]) => (
          <rect
            key={`n${from}`}
            x={LEFT + from * band}
            y={TOP - 8}
            width={(to - from) * band}
            height={PLOT_BOTTOM - TOP + 8}
            class="fill-night"
          />
        ))}
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={LEFT}
              x2={W - RIGHT}
              y1={y(v)}
              y2={y(v)}
              class="stroke-line"
              stroke-width="1"
            />
            <text x={LEFT - 5} y={y(v) + 3} text-anchor="end" class="fill-mute reading text-[9px]">
              {number(loc, v, 0)}
            </text>
          </g>
        ))}
        <line
          x1={LEFT}
          x2={W - RIGHT}
          y1={y(SHUT_BELOW)}
          y2={y(SHUT_BELOW)}
          class="stroke-mute"
          stroke-width="1"
          stroke-dasharray="3 3"
        />
        <text x={LEFT - 5} y={TOP - 10} text-anchor="end" class="fill-mute text-[9px]">
          g/m³
        </text>
        {selected && (
          <rect
            x={LEFT + hours.indexOf(selected) * band}
            y={TOP - 8}
            width={band}
            height={PLOT_BOTTOM - TOP + 8}
            class="stroke-accent fill-none"
            stroke-width="1.25"
          />
        )}
        <line x1={LEFT} x2={W - RIGHT} y1={y(0)} y2={y(0)} class="stroke-ink" stroke-width="1" />
        {hours.map((h, i) => {
          const x = LEFT + i * band
          const d = h.result.deltaRho
          const cx = x + band / 2
          const top = y(Math.max(d, 0))
          return (
            <g key={h.time}>
              <rect
                x={x + 1.5}
                width={band - 3}
                y={Math.min(y(0), y(d))}
                height={Math.abs(y(d) - y(0))}
                class={d >= 0 ? 'fill-drier' : 'fill-wetter'}
                opacity={selected && selected.time !== h.time ? 0.45 : 1}
              />
              {(h === plan.best || also.has(h)) && (
                <path
                  d={`M${cx - 4},${top - 9}h8l-4,6z`}
                  class={h === plan.best ? 'fill-ink stroke-ink' : 'stroke-ink fill-none'}
                  stroke-width="1.2"
                />
              )}
              {(h.precipitationProbability ?? 0) >= 50 && (
                <path d={`M${cx},${RAIN_Y - 5}${DROP}`} class="fill-mute" />
              )}
              {h.localHour % 3 === 0 && (
                <text x={cx} y={LABEL_Y} text-anchor="middle" class="fill-mute reading text-[9px]">
                  {String(h.localHour).padStart(2, '0')}
                </text>
              )}
              <rect
                x={x}
                y={0}
                width={band}
                height={H}
                fill="transparent"
                onPointerEnter={() => setSelected(h)}
                onClick={() => setSelected(h)}
              />
            </g>
          )
        })}
      </svg>
      <p class="reading border-line min-h-12 border-b pb-2 text-sm" aria-live="polite">
        {selected ? (
          <HourLine hour={selected} tz={tz} />
        ) : (
          <span class="text-mute">{t('plan.chartHint')}</span>
        )}
      </p>
      <figcaption>
        <ul class="text-mute grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <li class="flex items-center gap-2">
            <span class="bg-drier inline-block h-3 w-2.5" /> {t('plan.legendDrier')}
          </li>
          <li class="flex items-center gap-2">
            <span class="bg-wetter inline-block h-3 w-2.5" /> {t('plan.legendWetter')}
          </li>
          <li class="flex items-center gap-2">
            <svg viewBox="0 0 12 4" class="w-3 shrink-0" aria-hidden="true">
              <line x1="0" x2="12" y1="2" y2="2" class="stroke-mute" stroke-dasharray="3 2" />
            </svg>
            {t('plan.legendThreshold')}
          </li>
          <li class="flex items-center gap-2">
            <span class="bg-night border-line inline-block h-3 w-3 border" />{' '}
            {t('plan.legendNight')}
          </li>
          <li class="flex items-center gap-2">
            <Marker filled class="w-3" /> {t('plan.legendBest')}
          </li>
          <li class="flex items-center gap-2">
            <Marker filled={false} class="w-3" /> {t('plan.legendAlsoGood')}
          </li>
          <li class="flex items-center gap-2">
            <svg viewBox="0 0 8 10" class="h-3 w-3 shrink-0" aria-hidden="true">
              <path d={`M4,1${DROP}`} class="fill-mute" />
            </svg>
            {t('plan.legendRain')}
          </li>
        </ul>
      </figcaption>
    </figure>
  )
}

export function HourLine({ hour, tz }: { hour: PlanHour; tz?: string }) {
  const loc = locale.value
  const d = hour.result.deltaRho
  return (
    <>
      <span class="font-semibold">{clock(loc, hour.time, tz)}</span>{' '}
      {t('plan.hourLine', {
        t: temperature(loc, hour.outdoor.t, settings.value.temperatureUnit),
        rh: Math.round(hour.outdoor.rh),
        diff:
          d >= 0
            ? t('air.difference', { d: number(loc, d) })
            : t('air.differenceWetter', { d: number(loc, -d) }),
        rain: Math.round(hour.precipitationProbability ?? 0),
      })}
    </>
  )
}
