import { useState } from 'preact/hooks'
import { T_MAX, T_MIN } from '../domain/psychro'
import { clock, fromUnit, number, temperature, toUnit } from './format'
import { caps } from './parts'
import {
  activeRoom,
  CALIBRATION_WINDOW,
  locale,
  now,
  recordIndoor,
  session,
  settings,
  t,
} from './state'

const parse = (s: string) => Number(s.replace(',', '.'))

export function IndoorForm() {
  const unit = settings.value.temperatureUnit
  const last = activeRoom.value?.lastMeasurement
  const [temp, setTemp] = useState(last ? number(locale.value, toUnit(last.indoor.t, unit)) : '')
  const [rh, setRh] = useState(last ? String(Math.round(last.indoor.rh)) : '')
  const [invalid, setInvalid] = useState(false)
  const pending = session.value.calibration
  const calibrating =
    pending?.roomId === activeRoom.value?.id &&
    pending !== null &&
    now.value - pending.endedAt <= CALIBRATION_WINDOW

  const submit = (e: Event) => {
    e.preventDefault()
    const tc = fromUnit(parse(temp), unit)
    const h = parse(rh)
    const ok = temp !== '' && rh !== '' && tc >= T_MIN && tc <= T_MAX && h >= 1 && h <= 100
    setInvalid(!ok)
    if (ok) recordIndoor({ t: Math.round(tc * 10) / 10, rh: h })
  }

  return (
    <form onSubmit={submit} class="indoor space-y-3" noValidate>
      {!last && <p>{t('indoor.prompt')}</p>}
      {calibrating && <p class="note tone-open">{t('indoor.calibrate')}</p>}
      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="label mb-1">{caps(t('indoor.temperature', { unit: `°${unit}` }))}</span>
          <input
            inputMode="decimal"
            value={temp}
            onInput={(e) => setTemp(e.currentTarget.value)}
            class="field field-reading w-full"
            required
          />
        </label>
        <label class="block">
          <span class="label mb-1">{caps(t('indoor.humidity'))}</span>
          <input
            inputMode="decimal"
            value={rh}
            onInput={(e) => setRh(e.currentTarget.value)}
            class="field field-reading w-full"
            required
          />
        </label>
      </div>
      {invalid && (
        <p class="text-warn font-semibold" role="alert">
          {t('indoor.invalid', {
            min: temperature(locale.value, T_MIN, unit),
            max: temperature(locale.value, T_MAX, unit),
          })}
        </p>
      )}
      <div class="flex flex-wrap items-center gap-3">
        <button type="submit" class="button">
          {t('indoor.save')}
        </button>
        {last && (
          <span class="text-mute reading text-sm">
            {t('indoor.measuredAt', { time: clock(locale.value, last.time) })}
          </span>
        )}
      </div>
    </form>
  )
}
