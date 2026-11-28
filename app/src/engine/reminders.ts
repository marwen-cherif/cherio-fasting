// Reminders: recurring notifications chosen by the user, active during the Fast or during the Eating
// window (see GLOSSARY.md). Pure TypeScript, like the rest of the engine.
import { asLived, fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';

export type Reminder = {
  id: string;
  label: string;
  period: 'fast' | 'eating';
  paused: boolean;
} & ({ every: { minutes: number } } | { times: { hour: number; minute: number }[] });

export type ReminderNotification = { at: Date; title: string; body: string };

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/**
 * The active periods of a Reminder around [now, to]. A Broken Fast ends at its Broken time; a Skipped one
 * did not happen, so the Eating windows around it join.
 */
function periods(
  period: Reminder['period'],
  versions: PlanVersion[],
  now: Date,
  to: Date,
  declared: DeclaredStatus[],
  overrides: FastOverride[],
  ramadan?: RamadanContext,
): { start: Date; end: Date; ramadan?: true }[] {
  // A week and a day on each side finds the Fasts around the Eating windows that touch [now, to].
  const around = [new Date(now.getTime() - 8 * DAY_MS), new Date(to.getTime() + 8 * DAY_MS)] as const;
  const planned = fastsBetween(versions, ...around, overrides, ramadan);
  const fasts = planned.flatMap((f) => asLived(f, declared) ?? []);
  if (period === 'fast') {
    // No drinking during a Ramadan Fast: a Fast Reminder moves to the nights from Iftar to the next Imsak.
    const nights = planned
      .slice(1)
      .flatMap((next, i) => (planned[i].ramadan && next.ramadan ? [{ start: planned[i].end, end: next.start, ramadan: true as const }] : []));
    return [...fasts.filter((f) => !f.ramadan), ...nights];
  }
  return fasts.slice(1).map((next, i) => ({ start: fasts[i].end, end: next.start }));
}

/** Every Reminder notification after `now` and within `horizonDays`, in chronological order. */
export function reminderNotifications(
  reminders: Reminder[],
  versions: PlanVersion[],
  now: Date,
  horizonDays: number,
  declared: DeclaredStatus[] = [],
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): ReminderNotification[] {
  const to = new Date(now.getTime() + horizonDays * DAY_MS);
  return reminders
    .filter((r) => !r.paused)
    .flatMap((r) =>
      periods(r.period, versions, now, to, declared, overrides, ramadan).flatMap(({ start, end, ramadan: night }) => {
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
        const body = night ? "Entre l'Iftar et le Suhoor" : r.period === 'fast' ? 'Pendant le Fast' : "Pendant l'Eating window";
        return moments.map((at) => ({ at, title: r.label, body }));
      }),
    )
    .filter((n) => n.at > now && n.at <= to)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
