import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { T_MAX, T_MIN } from '../domain/psychro'
import type { WallClass } from '../domain/wall'
import { applyImport, ImportError, parseImport, type BackupData } from '../data/backup'
import type { Room } from '../data/model'
import { DesignPicker } from './DesignPicker'
import { fromUnit, number, toUnit } from './format'
import { install, installPrompt } from './install'
import { caps, Section } from './parts'
import { PlaceSearch } from './PlaceSearch'
import {
  activeRoom,
  deleteRoom,
  locale,
  newRoom,
  reloadAll,
  repos,
  rooms,
  settings,
  t,
  updateSettings,
  upsertRoom,
  volume,
} from './state'

const WALL_CLASSES: WallClass[] = [
  'uninsulatedCorner',
  'oldBuilding',
  'standard',
  'insulated',
  'measured',
]

const parse = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

export function Settings() {
  return (
    <>
      <RoomsSection />
      <PlaceSection />
      <DisplaySection />
      <NotificationSection />
      <Section title={t('settings.logTitle')}>
        <Field label={t('settings.humidThreshold')}>
          <input
            type="number"
            min={30}
            max={90}
            step={1}
            value={settings.value.humidThreshold}
            onChange={(e) => {
              const v = Number(e.currentTarget.value)
              if (v >= 30 && v <= 90) updateSettings({ humidThreshold: v })
            }}
            class="field field-reading w-24"
          />
        </Field>
      </Section>
      <ImportSection />
      {installPrompt.value && (
        <Section title={t('settings.appTitle')}>
          <p>{t('install.body')}</p>
          <div>
            <button type="button" class="button" onClick={() => void install()}>
              {t('install.action')}
            </button>
          </div>
        </Section>
      )}
      <Section title={t('settings.aboutTitle')}>
        <p>{t('settings.about')}</p>
        <p class="text-mute reading text-sm">{t('settings.version', { v: __APP_VERSION__ })}</p>
        <ul class="text-mute divide-line border-line divide-y border-y text-sm [&>li]:py-2">
          <li>{t('settings.creditWeather')}</li>
          <li>{t('settings.creditPlaces')}</li>
          <li>{t('settings.creditFormulas')}</li>
        </ul>
      </Section>
    </>
  )
}

function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <label class="block">
      <span class="label mb-1">{caps(label)}</span>
      {children}
    </label>
  )
}

function RoomsSection() {
  const [editing, setEditing] = useState<Room | null>(null)
  const loc = locale.value
  return (
    <Section title={t('settings.roomsTitle')}>
      <ul class="divide-line border-line divide-y border-b">
        {rooms.value.map((room) =>
          editing?.id === room.id ? (
            <li key={room.id} class="py-3">
              <RoomEditor room={editing} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={room.id} class="flex items-center justify-between gap-3 py-3">
              <div>
                <p class="font-semibold">
                  {room.name}
                  {room.id === activeRoom.value?.id && (
                    <span class="label ml-2 inline">{t('settings.active')}</span>
                  )}
                </p>
                <p class="text-mute reading text-sm">
                  {t('settings.roomSummary', {
                    v: number(loc, volume(room), 0),
                    wall: t(`wallClass.${room.wallClass}`),
                    f: number(loc, room.calibration, 2),
                  })}
                </p>
              </div>
              <button
                type="button"
                class="button-quiet button-small"
                onClick={() => setEditing(room)}
              >
                {t('settings.edit')}
              </button>
            </li>
          ),
        )}
      </ul>
      {editing && !rooms.value.some((r) => r.id === editing.id) && (
        <RoomEditor room={editing} onDone={() => setEditing(null)} />
      )}
      {!editing && (
        <button
          type="button"
          class="button-quiet"
          onClick={() => setEditing(newRoom(t('settings.newRoomName')))}
        >
          {t('settings.addRoom')}
        </button>
      )}
    </Section>
  )
}

function RoomEditor({ room, onDone }: { room: Room; onDone: () => void }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const [name, setName] = useState(room.name)
  const [area, setArea] = useState(number(loc, room.area))
  const [height, setHeight] = useState(number(loc, room.height, 2))
  const [wallClass, setWallClass] = useState<WallClass>(room.wallClass)
  const [surface, setSurface] = useState(
    room.measuredSurfaceT === null ? '' : number(loc, toUnit(room.measuredSurfaceT, unit)),
  )
  const [calibration, setCalibration] = useState(room.calibration)
  const [invalid, setInvalid] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isNew = !rooms.value.some((r) => r.id === room.id)

  const save = (e: Event) => {
    e.preventDefault()
    const a = parse(area)
    const h = parse(height)
    const s = surface.trim() === '' ? null : fromUnit(parse(surface), unit)
    const ok =
      name.trim() !== '' &&
      a > 0 &&
      a <= 1000 &&
      h >= 1.5 &&
      h <= 10 &&
      (s === null || (s >= T_MIN && s <= T_MAX))
    setInvalid(!ok)
    if (!ok) return
    upsertRoom({
      ...room,
      name: name.trim(),
      area: a,
      height: h,
      wallClass,
      measuredSurfaceT: s,
      calibration,
    })
    onDone()
  }

  return (
    <form onSubmit={save} class="space-y-3" noValidate>
      <Field label={t('settings.roomName')}>
        <input value={name} onInput={(e) => setName(e.currentTarget.value)} class="field w-full" />
      </Field>
      <div class="grid grid-cols-2 gap-3">
        <Field label={t('settings.area')}>
          <input
            inputMode="decimal"
            value={area}
            onInput={(e) => setArea(e.currentTarget.value)}
            class="field field-reading w-full"
          />
        </Field>
        <Field label={t('settings.height')}>
          <input
            inputMode="decimal"
            value={height}
            onInput={(e) => setHeight(e.currentTarget.value)}
            class="field field-reading w-full"
          />
        </Field>
      </div>
      <Field label={t('settings.wallClass')}>
        <select
          value={wallClass}
          onChange={(e) => setWallClass(e.currentTarget.value as WallClass)}
          class="field w-full"
        >
          {WALL_CLASSES.map((c) => (
            <option key={c} value={c}>
              {t(`wallClass.${c}`)}
            </option>
          ))}
        </select>
      </Field>
      {wallClass === 'measured' && (
        <Field label={t('settings.surfaceT', { unit: `°${unit}` })}>
          <input
            inputMode="decimal"
            value={surface}
            onInput={(e) => setSurface(e.currentTarget.value)}
            class="field field-reading w-full"
          />
        </Field>
      )}
      <p class="text-mute text-sm">
        {t('settings.calibration', { f: number(loc, calibration, 2) })}{' '}
        {calibration !== 1 && (
          <button type="button" class="link" onClick={() => setCalibration(1)}>
            {t('settings.calibrationReset')}
          </button>
        )}
      </p>
      {invalid && (
        <p class="text-warn font-semibold" role="alert">
          {t('settings.roomInvalid')}
        </p>
      )}
      <div class="flex flex-wrap gap-2">
        <button type="submit" class="button">
          {t('settings.save')}
        </button>
        <button type="button" class="button-quiet" onClick={onDone}>
          {t('place.cancel')}
        </button>
        {!isNew && rooms.value.length > 1 && (
          <button
            type="button"
            class="button-quiet text-warn ml-auto"
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true)
              deleteRoom(room.id)
              onDone()
            }}
          >
            {confirmDelete ? t('settings.deleteConfirm') : t('settings.delete')}
          </button>
        )}
      </div>
    </form>
  )
}

function PlaceSection() {
  const [changing, setChanging] = useState(false)
  const place = settings.value.place
  return (
    <Section title={t('settings.placeTitle')}>
      {changing ? (
        <PlaceSearch onDone={() => setChanging(false)} />
      ) : (
        <div class="flex items-center justify-between gap-3">
          <p class="font-semibold">{place ? place.name : t('settings.noPlace')}</p>
          <button type="button" class="button-quiet button-small" onClick={() => setChanging(true)}>
            {t('place.change')}
          </button>
        </div>
      )}
      <Field label={t('settings.provider')}>
        <select
          value={settings.value.provider}
          onChange={(e) =>
            updateSettings({ provider: e.currentTarget.value as 'openMeteo' | 'brightSky' })
          }
          class="field w-full"
        >
          <option value="openMeteo">{t('settings.providerOpenMeteo')}</option>
          <option value="brightSky">{t('settings.providerBrightSky')}</option>
        </select>
      </Field>
    </Section>
  )
}

function DisplaySection() {
  const s = settings.value
  return (
    <Section title={t('settings.displayTitle')}>
      <DesignPicker />
      <div class="grid gap-3 min-[400px]:grid-cols-2">
        <Field label={t('settings.language')}>
          <select
            value={s.locale}
            onChange={(e) =>
              updateSettings({ locale: e.currentTarget.value as 'system' | 'de' | 'en' })
            }
            class="field w-full"
          >
            <option value="system">{t('settings.system')}</option>
            <option value="de">Deutsch</option>
            <option value="en">English</option>
          </select>
        </Field>
        <Field label={t('settings.theme')}>
          <select
            value={s.theme}
            onChange={(e) =>
              updateSettings({ theme: e.currentTarget.value as 'system' | 'light' | 'dark' })
            }
            class="field w-full"
          >
            <option value="system">{t('settings.system')}</option>
            <option value="light">{t('settings.themeLight')}</option>
            <option value="dark">{t('settings.themeDark')}</option>
          </select>
        </Field>
        <Field label={t('settings.unit')}>
          <select
            value={s.temperatureUnit}
            onChange={(e) =>
              updateSettings({ temperatureUnit: e.currentTarget.value as 'C' | 'F' })
            }
            class="field w-full"
          >
            <option value="C">°C</option>
            <option value="F">°F</option>
          </select>
        </Field>
      </div>
    </Section>
  )
}

function NotificationSection() {
  const s = settings.value
  const supported = 'Notification' in window
  const [denied, setDenied] = useState(supported && Notification.permission === 'denied')

  const toggleNotifications = async (on: boolean) => {
    if (!on) return updateSettings({ notifications: 'off' })
    const permission = supported ? await Notification.requestPermission() : 'denied'
    setDenied(permission !== 'granted')
    updateSettings({ notifications: permission === 'granted' ? 'inApp' : 'off' })
  }

  return (
    <Section title={t('settings.notificationsTitle')}>
      <label class="flex min-h-11 items-start gap-3 py-1">
        <input
          type="checkbox"
          class="mt-1 size-[1.125rem] shrink-0"
          checked={s.reminders}
          onChange={(e) => updateSettings({ reminders: e.currentTarget.checked })}
        />
        <span>{t('settings.reminders')}</span>
      </label>
      <label class="flex min-h-11 items-start gap-3 py-1">
        <input
          type="checkbox"
          class="mt-1 size-[1.125rem] shrink-0"
          checked={s.notifications === 'inApp'}
          disabled={!supported}
          onChange={(e) => void toggleNotifications(e.currentTarget.checked)}
        />
        <span>{t('settings.systemNotifications')}</span>
      </label>
      {denied && <p class="note tone-warn">{t('settings.notificationsDenied')}</p>}
      <p class="text-mute text-sm">{t('settings.notificationsLimit')}</p>
    </Section>
  )
}

function ImportSection() {
  const [pending, setPending] = useState<BackupData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const confirmButton = useRef<HTMLButtonElement>(null)
  useEffect(() => confirmButton.current?.focus(), [pending])

  const read = async (file: File | undefined) => {
    setError(null)
    setDone(false)
    if (!file) return
    try {
      setPending(parseImport(repos, await file.text()))
    } catch (e) {
      if (!(e instanceof ImportError)) throw e
      setError(t(`import.${e.reason}`))
    }
  }

  return (
    <Section title={t('settings.dataTitle')}>
      <p class="text-mute text-sm">{t('settings.exportHint')}</p>
      <Field label={t('settings.import')}>
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => void read(e.currentTarget.files?.[0])}
          class="field-file block w-full text-sm"
        />
      </Field>
      {error && (
        <p class="note tone-warn" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <div
          class="readout tone-warn space-y-3"
          role="alertdialog"
          aria-labelledby="import-confirm"
          onKeyDown={(e) => e.key === 'Escape' && setPending(null)}
        >
          <p id="import-confirm">
            {t('settings.importConfirm', {
              rooms: pending.rooms.length,
              entries: pending.log.length,
            })}
          </p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="button"
              ref={confirmButton}
              onClick={() => {
                applyImport(repos, pending)
                reloadAll()
                setPending(null)
                setDone(true)
              }}
            >
              {t('settings.importReplace')}
            </button>
            <button type="button" class="button-quiet" onClick={() => setPending(null)}>
              {t('place.cancel')}
            </button>
          </div>
        </div>
      )}
      {done && (
        <p class="note tone-open" role="status">
          {t('settings.importDone')}
        </p>
      )}
    </Section>
  )
}
