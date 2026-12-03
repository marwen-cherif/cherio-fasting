// Ramadan notifications, to be scheduled locally by the app (ADR-0002). A manual Fast has no planned
// start or end, so nothing announces it.
import { declaredFor, fastsBetween, type DeclaredStatus, type Fast, type RamadanContext } from './schedule';

export type NotificationKind = 'suhoor' | 'iftar';
/** A switch per kind, and how long before Imsak the Suhoor reminder rings. */
export type NotificationSettings = Record<NotificationKind, boolean> & { suhoorMinutes: number };
/** The app writes the text: `fast` gives the times it shows. */
export type FastNotification = { kind: NotificationKind; at: Date; fast: Fast };

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
export const DEFAULT_SUHOOR_MINUTES = 30;

/**
 * Every enabled notification after `now` and within `horizonDays`, in chronological order: a Suhoor
 * reminder before Imsak and the Iftar of each Ramadan day, unless that day was declared Broken or Skipped.
 */
export function notificationsBetween(
  now: Date,
  settings: NotificationSettings,
  horizonDays: number,
  declared: DeclaredStatus[] = [],
  ramadan?: RamadanContext,
): FastNotification[] {
  const to = new Date(now.getTime() + horizonDays * DAY_MS);
  return fastsBetween([], now, to, [], ramadan)
    .filter((fast) => !declaredFor(fast, declared))
    .flatMap((fast): FastNotification[] => [
      { kind: 'suhoor', at: new Date(fast.start.getTime() - settings.suhoorMinutes * MINUTE_MS), fast },
      { kind: 'iftar', at: fast.end, fast },
    ])
    .filter((n) => settings[n.kind] && n.at > now && n.at <= to)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
