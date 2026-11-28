// Notifications computed from the Plan, to be scheduled locally by the app (ADR-0002).
import { clock } from '../format';
import { declaredFor, fastsBetween, type DeclaredStatus, type FastOverride, type PlanVersion, type RamadanContext } from './schedule';

export type NotificationKind = 'fastStart' | 'fastEnd' | 'eatingWindowEnding' | 'suhoor' | 'iftar';
/** A switch per kind, and how long before Imsak the Suhoor reminder rings. */
export type NotificationSettings = Record<NotificationKind, boolean> & { suhoorMinutes: number };
export type FastNotification = { kind: NotificationKind; at: Date; title: string; body: string };

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
/** How long before the end of the Eating window the user is warned. */
export const EATING_WINDOW_ENDING_MINUTES = 30;
export const DEFAULT_SUHOOR_MINUTES = 30;

/**
 * Every enabled notification after `now` and within `horizonDays`, in chronological order. A Broken or
 * Skipped Fast has none. A Ramadan Fast has a Suhoor reminder before Imsak and an Iftar notification.
 */
export function notificationsBetween(
  versions: PlanVersion[],
  now: Date,
  settings: NotificationSettings,
  horizonDays: number,
  declared: DeclaredStatus[] = [],
  overrides: FastOverride[] = [],
  ramadan?: RamadanContext,
): FastNotification[] {
  const to = new Date(now.getTime() + horizonDays * DAY_MS);
  return fastsBetween(versions, now, to, overrides, ramadan)
    .filter((fast) => !declaredFor(fast, declared))
    .flatMap((fast, i, fasts): FastNotification[] => {
      if (fast.ramadan) {
        return [
          {
            kind: 'suhoor',
            at: new Date(fast.start.getTime() - settings.suhoorMinutes * MINUTE_MS),
            title: 'Le Suhoor se termine bientôt',
            body: `Imsak à ${clock(fast.start)}.`,
          },
          { kind: 'iftar', at: fast.end, title: "C'est l'heure de l'Iftar", body: 'Le Fast est terminé.' },
        ];
      }
      const ending = new Date(fast.start.getTime() - EATING_WINDOW_ENDING_MINUTES * MINUTE_MS);
      // A Plan change can leave a shorter Eating window: never warn while the previous Fast is still on.
      const previousEnd = fasts[i - 1]?.end;
      const warning: FastNotification = {
        kind: 'eatingWindowEnding',
        at: ending,
        title: "L'Eating window se termine bientôt",
        body: `Le Fast commence à ${clock(fast.start)}.`,
      };
      return [
        ...(previousEnd && ending < previousEnd ? [] : [warning]),
        { kind: 'fastStart', at: fast.start, title: 'Le Fast commence', body: `Fin prévue à ${clock(fast.end)}.` },
        { kind: 'fastEnd', at: fast.end, title: 'Fast terminé', body: "L'Eating window est ouverte." },
      ];
    })
    .filter((n) => settings[n.kind] && n.at > now && n.at <= to)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
