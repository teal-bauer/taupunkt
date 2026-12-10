import type { ComponentChildren } from 'preact'
import { currentHour } from '../domain/forecast'
import { buildPlan, type NightRisk } from '../domain/plan'
import { absoluteHumidity, dewPoint, type Air } from '../domain/psychro'
import { recommendedMinutes } from '../domain/duration'
import { decide, type VerdictResult } from '../domain/verdict'
import { checkWall, type WallResult } from '../domain/wall'
import { estimateLitres } from '../domain/water'
import type { Room } from '../data/model'
import { clock, dateTime, number, temperature } from './format'
import { IndoorForm } from './IndoorForm'
import { PlaceSearch } from './PlaceSearch'
import {
  activeRoom,
  forecast,
  forecastLoading,
  locale,
  now,
  refreshForecast,
  settings,
  t,
} from './state'
import { WindowIcon } from './WindowIcon'

const SOURCES = {
  openMeteo: 'Open-Meteo.com (CC BY 4.0)',
  brightSky: 'Deutscher Wetterdienst via Bright Sky (CC BY 4.0)',
}

const VERDICT_STYLE = {
  open: 'text-open',
  short: 'text-short',
  keepShut: 'text-shut',
}

export function Now() {
  const { place, provider, temperatureUnit: unit } = settings.value
  if (!place) {
    return (
      <Section title={t('place.intro')}>
        <PlaceSearch />
      </Section>
    )
  }

  const room = activeRoom.value
  const indoor = room?.lastMeasurement?.indoor ?? null
  const snapshot = forecast.value?.snapshot ?? null
  const hour = snapshot ? currentHour(snapshot.hours, now.value) : null
  const outdoor = hour?.outdoor ?? null
  const fmtT = (c: number) => temperature(locale.value, c, unit)

  let advice: {
    result: VerdictResult
    minutes: number
    wall: WallResult
    nightRisk: NightRisk | null
  } | null = null
  if (room && indoor && hour && snapshot) {
    const wallSetting = {
      wallClass: room.wallClass,
      measuredSurfaceT: room.measuredSurfaceT ?? undefined,
    }
    advice = {
      result: decide({
        indoor,
        outdoor: hour.outdoor,
        precipitationProbability: hour.precipitationProbability,
      }),
      minutes: recommendedMinutes(hour.outdoor),
      wall: checkWall({ ...wallSetting, indoor, outdoorT: hour.outdoor.t }),
      nightRisk: buildPlan({ now: now.value, indoor, wall: wallSetting, forecast: snapshot.hours })
        .nightRisk,
    }
  }

  return (
    <>
      <WeatherStatus />
      {advice && room && (
        <VerdictPanel
          result={advice.result}
          minutes={advice.minutes}
          room={room}
          rainProbability={hour?.precipitationProbability ?? 0}
        />
      )}
      <Section title={t('indoor.title')}>
        <IndoorForm key={room?.id} />
      </Section>
      {outdoor && <AirTable indoor={indoor} outdoor={outdoor} />}
      {advice && (
        <Section title={t('wall.title')}>
          <WallText wall={advice.wall} fmtT={fmtT} />
        </Section>
      )}
      {advice?.nightRisk && (
        <Section title={t('night.title')}>
          <p>
            {t('night.body', {
              time: clock(locale.value, advice.nightRisk.hour.time, place.timezone),
              t: fmtT(advice.nightRisk.hour.outdoor.t),
              ts: fmtT(advice.nightRisk.wall.surfaceT),
              rh: Math.round(advice.nightRisk.wall.surfaceRh),
            })}
          </p>
          <WallWarning wall={advice.nightRisk.wall} />
        </Section>
      )}
      {snapshot && (
        <p class="text-mute text-sm">{t('weather.source', { source: SOURCES[provider] })}</p>
      )}
    </>
  )
}

function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="space-y-3">
      <h2 class="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function WeatherStatus() {
  const result = forecast.value
  const snapshot = result?.snapshot
  const tz = settings.value.place?.timezone
  if (forecastLoading.value && !snapshot) return <p class="text-mute">{t('weather.loading')}</p>
  if (!result || result.fresh) return null
  return (
    <div
      class="border-line flex flex-wrap items-center gap-3 rounded-md border px-3 py-2"
      role="status"
    >
      <p class="flex-1">
        {snapshot
          ? t('weather.stale', { time: dateTime(locale.value, snapshot.fetchedAt, tz) })
          : t('weather.none')}
      </p>
      <button
        type="button"
        class="button-quiet"
        onClick={() => void refreshForecast()}
        disabled={forecastLoading.value}
      >
        {t('weather.retry')}
      </button>
    </div>
  )
}

function VerdictPanel({
  result,
  minutes,
  room,
  rainProbability,
}: {
  result: VerdictResult
  minutes: number
  room: Room
  rainProbability: number
}) {
  const litres = estimateLitres(result.deltaRho, room.area * room.height, room.calibration)
  return (
    <section class="verdict-panel space-y-4" aria-live="polite">
      <div class={`flex items-center gap-5 ${VERDICT_STYLE[result.verdict]}`}>
        <WindowIcon verdict={result.verdict} class="size-20 shrink-0" />
        <div>
          <h2 class="text-3xl leading-tight font-bold tracking-tight">
            {t(`verdict.${result.verdict}`)}
          </h2>
          {result.verdict !== 'keepShut' && (
            <p class="text-xl font-semibold tabular-nums">{t('verdict.minutes', { n: minutes })}</p>
          )}
        </div>
      </div>
      <p>{t(`explain.${result.explanation}`, { n: minutes })}</p>
      {result.verdict !== 'keepShut' && (
        <p class="text-mute">{t('water.estimate', { l: number(locale.value, litres, 2) })}</p>
      )}
      {result.rain && (
        <p class="text-warn font-medium">{t('rain.note', { p: Math.round(rainProbability) })}</p>
      )}
    </section>
  )
}

function AirTable({ indoor, outdoor }: { indoor: Air | null; outdoor: Air }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const rows: [string, (a: Air) => string][] = [
    [t('air.temperature'), (a) => temperature(loc, a.t, unit)],
    [t('air.humidity'), (a) => `${number(loc, a.rh, 0)} %`],
    [t('air.dewPoint'), (a) => temperature(loc, dewPoint(a), unit)],
    [t('air.absolute'), (a) => `${number(loc, absoluteHumidity(a))} g/m³`],
  ]
  const delta = indoor ? absoluteHumidity(indoor) - absoluteHumidity(outdoor) : null
  return (
    <Section title={t('air.title')}>
      <table class="w-full tabular-nums">
        <thead>
          <tr class="text-mute text-left text-sm">
            <th scope="col" class="py-1 font-normal">
              <span class="sr-only">{t('air.title')}</span>
            </th>
            {indoor && (
              <th scope="col" class="py-1 text-right font-normal">
                {t('air.indoor')}
              </th>
            )}
            <th scope="col" class="py-1 text-right font-normal">
              {t('air.outdoor')}
            </th>
          </tr>
        </thead>
        <tbody class="divide-line divide-y">
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row" class="py-2 text-left font-normal">
                {label}
              </th>
              {indoor && <td class="py-2 text-right">{value(indoor)}</td>}
              <td class="py-2 text-right">{value(outdoor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {delta !== null && (
        <p class="text-mute">
          {delta >= 0
            ? t('air.difference', { d: number(loc, delta) })
            : t('air.differenceWetter', { d: number(loc, -delta) })}
        </p>
      )}
    </Section>
  )
}

function WallText({ wall, fmtT }: { wall: WallResult; fmtT: (c: number) => string }) {
  return (
    <>
      <p>{t('wall.body', { t: fmtT(wall.surfaceT), rh: Math.round(wall.surfaceRh) })}</p>
      <WallWarning wall={wall} />
    </>
  )
}

function WallWarning({ wall }: { wall: WallResult }) {
  if (wall.condensation) return <p class="text-warn font-medium">{t('wall.condensation')}</p>
  if (wall.mould) return <p class="text-warn font-medium">{t('wall.mould')}</p>
  return <p class="text-mute">{t('wall.ok')}</p>
}
