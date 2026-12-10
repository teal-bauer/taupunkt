import { currentHour } from './forecast'
import type { Plan } from './plan'

export const MAX_REMINDERS_PER_DAY = 3

export interface ReminderState {
  /** Place-local day (YYYY-MM-DD) the count belongs to. */
  day: string
  count: number
  /** Start time of the hour slot of the last reminder. */
  lastSlot: number
}

/**
 * The hour slot to remind about now, or null. Due when the current hour is daytime, says `open`,
 * is the best or an also-good hour, has not been reminded about, and today's limit is not reached.
 */
export function dueReminder(plan: Plan, now: number, today: string, state: ReminderState) {
  const hour = currentHour(plan.hours, now)
  if (!hour || !hour.daytime || hour.result.verdict !== 'open') return null
  if (hour !== plan.best && !plan.alsoGood.includes(hour)) return null
  if (state.lastSlot === hour.time) return null
  if (state.day === today && state.count >= MAX_REMINDERS_PER_DAY) return null
  return hour
}

export function afterReminder(state: ReminderState, today: string, slot: number): ReminderState {
  return { day: today, count: state.day === today ? state.count + 1 : 1, lastSlot: slot }
}
