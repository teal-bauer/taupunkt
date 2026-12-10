import { useState } from 'preact/hooks'
import { weeklySummary } from '../domain/summary'
import { exportData } from '../data/backup'
import { logToCsv } from '../data/csv'
import type { LogEntry } from '../data/model'
import { isoDay, number, stamp, temperature } from './format'
import { caps, Reading, Section } from './parts'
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
      <Section title={t('log.summaryTitle')} class="print:hidden">
        <dl class="divide-line border-line grid grid-cols-3 divide-x border-y print:hidden">
          <Stat value={`≈ ${litres} l`} label={t('log.liters')} />
          <Stat value={String(summary.airings)} label={t('log.airings')} />
          <Stat
            value={String(summary.humidHours)}
            label={t('log.humidHours', { threshold: settings.value.humidThreshold })}
          />
        </dl>
        <div class="flex flex-wrap items-center gap-3 print:hidden">
          <button type="button" class="button-quiet button-small" onClick={() => void share()}>
            {t('log.share')}
          </button>
          {shared && <span class="text-mute text-sm">{t('log.copied')}</span>}
        </div>
      </Section>

      <section class="section space-y-3 print:border-0 print:p-0">
        <div class="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <h2 class="section-title">{t('log.title')}</h2>
          <div class="segmented" role="group">
            {(['day', 'all'] as const).map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                {t(r === 'day' ? 'log.last24h' : 'log.all')}
              </button>
            ))}
          </div>
        </div>
        {entries.length === 0 ? (
          <div class="empty print:hidden">
            <p>{t('log.empty')}</p>
            <a href="#now" class="link">
              {t('plan.toNow')}
            </a>
          </div>
        ) : (
          <ul class="divide-line border-line divide-y border-b print:hidden">
            {entries.map((e) => (
              <EntryItem key={e.id} entry={e} />
            ))}
          </ul>
        )}
        <PrintView entries={entries} />
      </section>

      <Section title={t('log.exportTitle')} class="print:hidden">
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
    </>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div class="flex flex-col-reverse justify-end gap-1 px-3 py-3 first:pl-0 last:pr-0">
      <dt class="label">{caps(label)}</dt>
      <dd class="text-figure font-semibold">
        <Reading value={value} />
      </dd>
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
    <li class="space-y-1 py-3">
      <div class="flex items-baseline justify-between gap-3">
        <span class="label">
          {t(entry.kind === 'airing' ? 'log.airing' : 'log.measurement')}
          <span class="text-mute font-normal">, {stamp(loc, entry.time)}</span>
        </span>
        <span class="text-mute text-sm">{roomName(entry.roomId)}</span>
      </div>
      {entry.kind === 'measurement' ? (
        <p class="reading">{air(entry.indoor)}</p>
      ) : (
        <>
          <p class="reading">
            {t('log.airingLine', {
              actual: entry.actualMinutes,
              planned: entry.plannedMinutes,
              l: number(loc, entry.litres, 2),
            })}
          </p>
          <p class="text-mute reading text-sm">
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
        <h1 class="screen-title">{t('log.printTitle')}</h1>
        <p>
          {t('log.printMeta', {
            date: stamp(loc, Date.now()),
            place: place ? place.name : '-',
          })}
        </p>
      </header>
      <table class="data-table data-table-compact text-sm [&_td]:align-top">
        <thead>
          <tr>
            <th scope="col">{caps(t('log.colDate'))}</th>
            <th scope="col">{caps(t('log.colRoom'))}</th>
            <th scope="col">{caps(t('log.colType'))}</th>
            <th scope="col">{caps(t('air.indoor'))}</th>
            <th scope="col">{caps(t('air.outdoor'))}</th>
            <th scope="col" class="num">
              {caps(t('log.colMinutes'))}
            </th>
            <th scope="col" class="num">
              {t('log.colLitres')}
            </th>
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
              <td class="num">
                {e.kind === 'airing' && `${e.actualMinutes} / ${e.plannedMinutes}`}
              </td>
              <td class="num">{e.kind === 'airing' && number(loc, e.litres, 2)}</td>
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
