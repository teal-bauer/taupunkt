import { useState } from 'preact/hooks'
import {
  absoluteHumidity,
  dewPoint,
  saturationVapourPressure,
  surfaceLimitTemperature,
  T_MAX,
  T_MIN,
  vapourPressure,
} from '../domain/psychro'
import { checkWall } from '../domain/wall'
import { fromUnit, number, temperature, toUnit } from './format'
import { caps, Reading, SurfaceScale, WallWarning } from './parts'
import { activeRoom, locale, settings, t } from './state'

const parse = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

export function Calculator() {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const last = activeRoom.value?.lastMeasurement?.indoor ?? { t: 20, rh: 50 }
  const [temp, setTemp] = useState(number(loc, toUnit(last.t, unit)))
  const [rh, setRh] = useState(String(Math.round(last.rh)))
  const [surface, setSurface] = useState('')

  const air = { t: fromUnit(parse(temp), unit), rh: parse(rh) }
  const valid = air.t >= T_MIN && air.t <= T_MAX && air.rh >= 1 && air.rh <= 100
  const surfaceT = fromUnit(parse(surface), unit)
  const surfaceValid = surfaceT >= T_MIN && surfaceT <= T_MAX
  const fmtT = (c: number) => temperature(loc, c, unit)
  const wall =
    valid && surfaceValid
      ? checkWall({ indoor: air, outdoorT: 0, wallClass: 'measured', measuredSurfaceT: surfaceT })
      : null

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label class="block">
      <span class="label mb-1">{caps(label)}</span>
      <input
        inputMode="decimal"
        value={value}
        onInput={(e) => set(e.currentTarget.value)}
        class="field field-reading w-full"
      />
    </label>
  )

  return (
    <section class="space-y-6">
      <h2 class="screen-title">{t('calc.title')}</h2>
      <div class="grid grid-cols-2 gap-3">
        {field(t('indoor.temperature', { unit: `°${unit}` }), temp, setTemp)}
        {field(t('indoor.humidity'), rh, setRh)}
      </div>
      {!valid && (
        <p class="text-warn font-semibold" role="alert">
          {t('indoor.invalid', { min: fmtT(T_MIN), max: fmtT(T_MAX) })}
        </p>
      )}
      {valid && (
        <dl class="border-line border-t" aria-live="polite">
          <Row
            label={t('air.dewPoint')}
            value={fmtT(dewPoint(air))}
            note={t('calc.dewPointNote')}
          />
          <Row
            label={t('calc.mouldLimit')}
            value={fmtT(surfaceLimitTemperature(air))}
            note={t('calc.mouldLimitNote')}
          />
          <Row label={t('air.absolute')} value={`${number(loc, absoluteHumidity(air))} g/m³`} />
          <Row label={t('calc.vapourPressure')} value={`${number(loc, vapourPressure(air))} hPa`} />
          <Row
            label={t('calc.saturationPressure')}
            value={`${number(loc, saturationVapourPressure(air.t))} hPa`}
          />
        </dl>
      )}
      <div class="section">
        <h3 class="section-title">{t('calc.surfaceTitle')}</h3>
        <div class="grid grid-cols-2 gap-3">
          {field(t('calc.surfaceTemperature', { unit: `°${unit}` }), surface, setSurface)}
        </div>
        {wall && (
          <div aria-live="polite" class="space-y-3">
            <p class="reading">{t('calc.surfaceRh', { rh: Math.round(wall.surfaceRh) })}</p>
            <SurfaceScale rh={wall.surfaceRh} />
            <WallWarning wall={wall} />
          </div>
        )}
      </div>
    </section>
  )
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div class="reading-row">
      <dt>{label}</dt>
      <dd class="text-title font-semibold">
        <Reading value={value} />
      </dd>
      {note && <dd class="text-mute mt-0.5 w-full text-sm">{note}</dd>}
    </div>
  )
}
