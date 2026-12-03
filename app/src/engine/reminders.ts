// Reminders: recurring notifications chosen by the user, active during the Fast in progress or during the
// Eating window (see GLOSSARY.md). Pure TypeScript, like the rest of the engine.
import { ended, homeState, type ManualFast } from './fasts';

export type Reminder = {
  id: string;
  label: string;
  period: 'fast' | 'eating';
  paused: boolean;
} & ({ every: { minutes: number } } | { times: { hour: number; minute: number }[] });

/** `when` is the period it rings in. */
export type ReminderNotification = { at: Date; label: string; when: 'fast' | 'eating' };

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/**
 * The active period of a Reminder within [now, to]: from the start of the Fast in progress, or from the end
 * of the last Fast for the Eating window. A manual Fast has no planned end, so it runs to `to`, and the
 * notifications are rescheduled when it stops (design.md, D6).
 */
function periods(period: Reminder['period'], fasts: ManualFast[], to: Date): { start: Date; end: Date }[] {
  const state = homeState(fasts, to);
  if (period === 'fast') return state.kind === 'fasting' ? [{ start: state.fast.start, end: to }] : [];
  const last = ended(fasts).at(-1);
  if (!last) return [];
  const next = fasts.find((f) => f.start >= last.end);
  return [{ start: last.end, end: next && next.start < to ? next.start : to }];
}

/** Every Reminder notification after `now` and within `horizonDays`, in chronological order. */
export function reminderNotifications(reminders: Reminder[], fasts: ManualFast[], now: Date, horizonDays: number): ReminderNotification[] {
  const to = new Date(now.getTime() + horizonDays * DAY_MS);
  return reminders
    .filter((r) => !r.paused)
    .flatMap((r) =>
      periods(r.period, fasts, to).flatMap(({ start, end }) => {
        const moments: Date[] = [];
        if ('every' in r) {
          for (let t = start.getTime() + r.every.minutes * MINUTE_MS; t < end.getTime(); t += r.every.minutes * MINUTE_MS) {
            moments.push(new Date(t));
          }
        } else {
          // Each day the period touches, at the wall-clock times, so they hold across DST changes.
          for (let d = new Date(start.getFullYear(), start.getMonth(), start.getDate()); d < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
            for (const { hour, minute } of r.times) {
              const moment = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute);
              if (moment >= start && moment < end) moments.push(moment);
            }
          }
        }
        return moments.map((at) => ({ at, label: r.label, when: r.period }));
      }),
    )
    .filter((n) => n.at > now && n.at <= to)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
