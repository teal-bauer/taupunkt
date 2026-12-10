import { useState } from 'preact/hooks'
import { weeklySummary } from '../domain/summary'
import { exportData } from '../data/backup'
import { logToCsv } from '../data/csv'
import type { LogEntry } from '../data/model'
import { isoDay, number, stamp, temperature } from './format'
import { Section } from './parts'
import { log, locale, now, repos, rooms, settings, t } from './state'
import { SOURCES } from './sources'

const DAY = 86_400_000

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function Log() {
  const [range, setRange] = useState<'day' | 'all'>('day')
  const [shared, setShared] = useState(false)
  const loc = locale.value
  const entries = log.value
    .filter((e) => range === 'all' || e.time > now.value - DAY)
    .sort((a, b) => b.time - a.time)
  const summary = weeklySummary(log.value, now.value, settings.value.humidThreshold)
  const litres = number(loc, summary.litres, 2)

  const share = async () => {
    const text = t('log.shareText', { l: litres })
    if (navigator.share) {
      try {
        await navigator.share({ text })
      } catch {
        // Closing the share sheet rejects; nothing to do.
      }
    } else {
      await navigator.clipboard.writeText(text)
      setShared(true)
    }
  }

  return (
    <>
      <div class="print:hidden">
        <Section title={t('log.summaryTitle')}>
          <dl class="grid grid-cols-3 gap-3 text-center tabular-nums print:hidden">
            <Stat value={`≈ ${litres} l`} label={t('log.litres')} />
            <Stat value={String(summary.airings)} label={t('log.airings')} />
            <Stat
              value={String(summary.humidHours)}
              label={t('log.humidHours', { threshold: settings.value.humidThreshold })}
            />
          </dl>
          <div class="flex flex-wrap items-center gap-3 print:hidden">
            <button type="button" class="button-quiet" onClick={() => void share()}>
              {t('log.share')}
            </button>
            {shared && <span class="text-mute text-sm">{t('log.copied')}</span>}
          </div>
        </Section>
      </div>

      <section class="space-y-3">
        <div class="flex items-center justify-between gap-3 print:hidden">
          <h2 class="text-lg font-semibold">{t('log.title')}</h2>
          <div class="border-line flex overflow-hidden rounded-md border" role="group">
            {(['day', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                class="aria-pressed:bg-ink aria-pressed:text-fog px-3 py-1.5"
              >
                {t(r === 'day' ? 'log.last24h' : 'log.all')}
              </button>
            ))}
          </div>
        </div>
        {entries.length === 0 ? (
          <p class="text-mute print:hidden">{t('log.empty')}</p>
        ) : (
          <ul class="divide-line divide-y print:hidden">
            {entries.map((e) => (
              <EntryItem key={e.id} entry={e} />
            ))}
          </ul>
        )}
        <PrintView entries={entries} />
      </section>

      <div class="print:hidden">
        <Section title={t('log.exportTitle')}>
          <div class="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              class="button-quiet"
              onClick={() =>
                download(
                  `taupunkt-${isoDay(now.value)}.json`,
                  'application/json',
                  exportData(repos, Date.now()),
                )
              }
            >
              {t('log.exportJson')}
            </button>
            <button
              type="button"
              class="button-quiet"
              onClick={() =>
                download(
                  `taupunkt-${isoDay(now.value)}.csv`,
                  'text/csv',
                  logToCsv(log.value, rooms.value),
                )
              }
            >
              {t('log.exportCsv')}
            </button>
            <button type="button" class="button-quiet" onClick={() => window.print()}>
              {t('log.print')}
            </button>
          </div>
        </Section>
      </div>
    </>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div class="flex flex-col-reverse">
      <dt class="text-mute text-sm">{label}</dt>
      <dd class="text-xl font-semibold">{value}</dd>
    </div>
  )
}

const roomName = (id: string) => rooms.value.find((r) => r.id === id)?.name ?? '?'

function EntryItem({ entry }: { entry: LogEntry }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const air = (a: { t: number; rh: number }) =>
    `${temperature(loc, a.t, unit)}, ${Math.round(a.rh)} %`
  return (
    <li class="space-y-0.5 py-2">
      <div class="text-mute flex justify-between gap-3 text-sm">
        <span>{stamp(loc, entry.time)}</span>
        <span>{roomName(entry.roomId)}</span>
      </div>
      {entry.kind === 'measurement' ? (
        <p>
          {t('log.measurement')}: {air(entry.indoor)}
        </p>
      ) : (
        <>
          <p>
            {t('log.airingLine', {
              actual: entry.actualMinutes,
              planned: entry.plannedMinutes,
              l: number(loc, entry.litres, 2),
            })}
          </p>
          <p class="text-mute text-sm">
            {t('log.airingAir', { indoor: air(entry.indoor), outdoor: air(entry.outdoor) })}
          </p>
        </>
      )}
    </li>
  )
}

function PrintView({ entries }: { entries: LogEntry[] }) {
  const loc = locale.value
  const unit = settings.value.temperatureUnit
  const place = settings.value.place
  const fmtT = (c: number) => temperature(loc, c, unit)
  return (
    <div class="hidden space-y-4 print:block">
      <header>
        <h1 class="text-xl font-bold">{t('log.printTitle')}</h1>
        <p>
          {t('log.printMeta', {
            date: stamp(loc, Date.now()),
            place: place ? place.name : '-',
          })}
        </p>
      </header>
      <table class="w-full text-sm tabular-nums [&_td]:py-1 [&_td]:pr-3 [&_td]:align-top [&_th]:pr-3 [&_th]:pb-1">
        <thead>
          <tr class="text-left">
            <th scope="col">{t('log.colDate')}</th>
            <th scope="col">{t('log.colRoom')}</th>
            <th scope="col">{t('log.colType')}</th>
            <th scope="col">{t('air.indoor')}</th>
            <th scope="col">{t('air.outdoor')}</th>
            <th scope="col">{t('log.colMinutes')}</th>
            <th scope="col">{t('log.colLitres')}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td class="whitespace-nowrap">{stamp(loc, e.time)}</td>
              <td>{roomName(e.roomId)}</td>
              <td>{t(e.kind === 'airing' ? 'log.airing' : 'log.measurement')}</td>
              <td class="whitespace-nowrap">
                {fmtT(e.indoor.t)}, {Math.round(e.indoor.rh)} %
              </td>
              <td class="whitespace-nowrap">
                {e.kind === 'airing' && `${fmtT(e.outdoor.t)}, ${Math.round(e.outdoor.rh)} %`}
              </td>
              <td>{e.kind === 'airing' && `${e.actualMinutes} / ${e.plannedMinutes}`}</td>
              <td>{e.kind === 'airing' && number(loc, e.litres, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer class="text-sm">
        {t('log.printFooter', { source: SOURCES[settings.value.provider] })}
      </footer>
    </div>
  )
}
