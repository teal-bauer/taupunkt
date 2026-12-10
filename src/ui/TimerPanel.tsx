import { useEffect, useState } from 'preact/hooks'
import { cancelTimer, finishTimer, rooms, session, t } from './state'

const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function TimerPanel() {
  const timer = session.value.timer
  const [clock, setClock] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!timer) return null

  const total = timer.plannedMinutes * 60_000
  const elapsed = clock - timer.startedAt
  const done = elapsed >= total
  const room = rooms.value.find((r) => r.id === timer.roomId)

  return (
    <section class="verdict-panel space-y-4" aria-labelledby="timer-title">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="timer-title" class="text-lg font-semibold">
          {done ? t('timer.doneTitle') : t('timer.running', { room: room?.name ?? '' })}
        </h2>
        <p class="text-3xl font-bold tabular-nums" role="timer" aria-live="off">
          {mmss(done ? elapsed - total : total - elapsed)}
        </p>
      </div>
      <div class="bg-line h-1.5 overflow-hidden rounded-full">
        <div
          class="bg-open h-full motion-safe:transition-[width]"
          style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }}
        />
      </div>
      <p>{done ? t('timer.done') : t('timer.hint', { n: timer.plannedMinutes })}</p>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="button" onClick={finishTimer}>
          {t('timer.finish')}
        </button>
        <button type="button" class="button-quiet" onClick={cancelTimer}>
          {t('timer.cancel')}
        </button>
      </div>
    </section>
  )
}
