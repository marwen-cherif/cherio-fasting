// Reminders: recurring notifications chosen by the user, active during the Fast or during the Eating
// window (see GLOSSARY.md). Pure TypeScript, like the rest of the engine.
import { asLived, fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';

export type Reminder = {
  id: string;
  label: string;
  period: 'fast' | 'eating';
  paused: boolean;
} & ({ every: { minutes: number } } | { times: { hour: number; minute: number }[] });

/** `when` is the period it rings in: `night` is between Iftar and Suhoor during the Ramadan period. */
export type ReminderNotification = { at: Date; label: string; when: 'fast' | 'eating' | 'night' };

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
): { start: Date; end: Date; night?: true }[] {
  // A week and a day on each side finds the Fasts around the Eating windows that touch [now, to].
  const around = [new Date(now.getTime() - 8 * DAY_MS), new Date(to.getTime() + 8 * DAY_MS)] as const;
  const planned = fastsBetween(versions, ...around, overrides, ramadan);
  const fasts = planned.flatMap((f) => asLived(f, declared) ?? []);
  if (period === 'fast' && ramadan) {
    // No drinking during a Ramadan Fast: a Fast Reminder moves to each night that ends at a Suhoor, from
    // Iftar (on the eve of day 1, the Iftar time of that day) to Imsak. Declared statuses do not move Iftar.
    const nights = planned.slice(1).flatMap((next, i) => {
      if (!next.ramadan) return [];
      const d = next.plannedStart;
      const eve = ramadan.times(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)).iftar;
      const start = planned[i].ramadan || planned[i].end > eve ? planned[i].end : eve;
      return [{ start, end: next.start, night: true as const }];
    });
    return [...fasts.filter((f) => !f.ramadan), ...nights];
  }
  if (period === 'fast') return fasts;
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
      periods(r.period, versions, now, to, declared, overrides, ramadan).flatMap(({ start, end, night }) => {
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
        const when = night ? ('night' as const) : r.period;
        return moments.map((at) => ({ at, label: r.label, when }));
      }),
    )
    .filter((n) => n.at > now && n.at <= to)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
