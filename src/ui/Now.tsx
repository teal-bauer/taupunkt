import { currentHour } from '../domain/forecast'
import { buildPlan, type ForecastHour } from '../domain/plan'
import { absoluteHumidity, dewPoint, type Air } from '../domain/psychro'
import { recommendedMinutes } from '../domain/duration'
import { decide, type VerdictResult } from '../domain/verdict'
import { checkWall } from '../domain/wall'
import { estimateLitres } from '../domain/water'
import type { Room } from '../data/model'
import { dateTime, number, temperature } from './format'
import { IndoorForm } from './IndoorForm'
import { NightRiskCard, Reading, Section, VERDICT_TONE, WallCard } from './parts'
import { PlaceSearch } from './PlaceSearch'
import { RoomPicker } from './RoomPicker'
import { TimerPanel } from './TimerPanel'
import {
  activeRoom,
  forecast,
  forecastLoading,
  locale,
  now,
  refreshForecast,
  session,
  settings,
  startTimer,
  t,
} from './state'
import { SOURCES } from './sources'
import { WindowIcon } from './WindowIcon'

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

  const advice =
    room && indoor && hour && snapshot
      ? adviseNow(room, indoor, hour.outdoor, hour.precipitationProbability, snapshot.hours)
      : null

  return (
    <>
      <WeatherStatus />
      <TimerPanel />
      {advice && room && !session.value.timer && (
        <VerdictPanel
          result={advice.result}
          minutes={advice.minutes}
          room={room}
          rainProbability={hour?.precipitationProbability ?? 0}
          onStart={() => startTimer(advice.start)}
        />
      )}
      <Section title={t('indoor.title')}>
        <RoomPicker />
        <IndoorForm key={room?.id} />
      </Section>
      {outdoor && <AirTable indoor={indoor} outdoor={outdoor} />}
      {advice && (
        <WallCard title={t('wall.title')} wall={advice.wall}>
          {t('wall.body', { t: fmtT(advice.wall.surfaceT), rh: Math.round(advice.wall.surfaceRh) })}
        </WallCard>
      )}
      {advice?.nightRisk && <NightRiskCard risk={advice.nightRisk} />}
      {snapshot && (
        <p class="text-mute border-line border-t pt-3 text-sm">
          {t('weather.source', { source: SOURCES[provider] })}
        </p>
      )}
    </>
  )
}

function adviseNow(
  room: Room,
  indoor: Air,
  outdoor: Air,
  precipitationProbability: number | undefined,
  hours: ForecastHour[],
) {
  const wall = { wallClass: room.wallClass, measuredSurfaceT: room.measuredSurfaceT ?? undefined }
  const result = decide({ indoor, outdoor, precipitationProbability })
  const minutes = recommendedMinutes(outdoor)
  return {
    result,
    minutes,
    wall: checkWall({ ...wall, indoor, outdoorT: outdoor.t }),
    nightRisk: buildPlan({ now: now.value, indoor, wall, forecast: hours }).nightRisk,
    start: { indoor, outdoor, verdict: result.verdict, minutes },
  }
}

function WeatherStatus() {
  const result = forecast.value
  const snapshot = result?.snapshot
  const tz = settings.value.place?.timezone
  if (forecastLoading.value && !snapshot) return <p class="text-mute">{t('weather.loading')}</p>
  if (!result || result.fresh) return null
  return (
    <div
      class={`note ${snapshot ? 'tone-short' : 'tone-warn'} flex flex-wrap items-center gap-3`}
      role="status"
    >
      <p class="flex-1">
        {snapshot
          ? t('weather.stale', { time: dateTime(locale.value, snapshot.fetchedAt, tz) })
          : t('weather.none')}
      </p>
      <button
        type="button"
        class="button-quiet button-small"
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
  onStart,
}: {
  result: VerdictResult
  minutes: number
  room: Room
  rainProbability: number
  onStart: () => void
}) {
  const litres = estimateLitres(result.deltaRho, room.area * room.height, room.calibration)
  const airing = result.verdict !== 'keepShut'
  const design = settings.value.design ?? 'paper'
  const themedVerdict = result.verdict === 'open' && design !== 'paper'
  return (
    <section class={`readout verdict ${VERDICT_TONE[result.verdict]} space-y-4`} aria-live="polite">
      <div class="verdict-heading flex items-center gap-4">
        {themedVerdict ? (
          design !== 'signal' && <span class="design-art" aria-hidden="true" />
        ) : (
          <WindowIcon verdict={result.verdict} class="text-tone size-[4.5rem] shrink-0" />
        )}
        <div class="verdict-title space-y-1">
          <h2 class="text-tone text-display font-semibold tracking-tight">
            {t(`verdict.${result.verdict}`)}
          </h2>
          {airing && (
            <p class="reading text-title">
              {themedVerdict && design === 'signal' ? (
                <>
                  <span class="sr-only">{t('verdict.minutes', { n: minutes })}</span>
                  <span aria-hidden="true">{String(minutes).padStart(2, '0')}:00</span>
                </>
              ) : (
                t('verdict.minutes', { n: minutes })
              )}
            </p>
          )}
        </div>
      </div>
      <p class="text-lg leading-snug">{t(`explain.${result.explanation}`, { n: minutes })}</p>
      {airing && (
        <p class="text-mute reading">
          {t('water.estimate', { l: number(locale.value, litres, 2) })}
        </p>
      )}
      {result.rain && (
        <p class="note tone-warn">{t('rain.note', { p: Math.round(rainProbability) })}</p>
      )}
      {airing && (
        <button type="button" class="button w-full sm:w-auto" onClick={onStart}>
          {design !== 'paper' && (
            <svg viewBox="0 0 20 20" width="19" height="19" fill="currentColor" aria-hidden="true">
              <path d="M4 2.5a1 1 0 0 1 1.5-.86l12 7.5a1 1 0 0 1 0 1.72l-12 7.5a1 1 0 0 1-1.5-.86Z" />
            </svg>
          )}
          {t('timer.start', { n: minutes })}
        </button>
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
      <table class="data-table">
        <thead>
          <tr>
            <th scope="col">
              <span class="sr-only">{t('air.title')}</span>
            </th>
            {indoor && (
              <th scope="col" class="num">
                {t('air.indoor')}
              </th>
            )}
            <th scope="col" class="num">
              {t('air.outdoor')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {indoor && (
                <td class="num">
                  <Reading value={value(indoor)} />
                </td>
              )}
              <td class="num">
                <Reading value={value(outdoor)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {delta !== null && (
        <p class="reading">
          {delta >= 0
            ? t('air.difference', { d: number(loc, delta) })
            : t('air.differenceWetter', { d: number(loc, -delta) })}
        </p>
      )}
    </Section>
  )
}
