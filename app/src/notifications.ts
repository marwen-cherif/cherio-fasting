// Thin adapter: replaces the notifications scheduled with Expo by the list the engine computes (ADR-0002).
// After a reboot, expo-notifications restores the scheduled notifications itself.
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { notificationsBetween, type FastNotification } from './engine/notifications';
import { ramadanConfirmationNotifications } from './engine/ramadan';
import { reminderNotifications, type ReminderNotification } from './engine/reminders';
import { clock } from './format';
import { longDay, t } from './i18n';
import { loadPlanVersions } from './storage/plans';
import { loadRamadanContext, loadRamadanPeriods } from './storage/ramadan';
import { loadReminders } from './storage/reminders';
import { loadNotificationSettings } from './storage/settings';
import { loadOverrides } from './storage/overrides';
import { loadDeclaredStatuses } from './storage/statuses';

// shortcut: the horizon only moves forward when the app is opened, so notifications stop after
// 14 days without opening it; upgrade to a background task (expo-background-task) if that matters.
const HORIZON_DAYS = 14;
// iOS keeps at most 64 scheduled notifications. The Fast ones (at most 3 a day, so 42) always go first;
// the Ramadan confirmation request comes next, then Reminders fill the rest, earliest first, and the next
// ones follow at the next opening.
const MAX_SCHEDULED = 60;
const CHANNEL_ID = 'fasts';

/** Title and text of a Fast notification, in the app's language. */
function fastContent({ kind, fast }: FastNotification) {
  const time = clock(kind === 'fastStart' ? fast.end : fast.start);
  return { title: t(`notifications.${kind}`), body: t(`notifications.${kind}Body`, { time }) };
}

const REMINDER_WHEN = { fast: 'reminders.duringFast', eating: 'reminders.duringEating', night: 'reminders.betweenIftarAndSuhoor' } as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function reschedule() {
  const [versions, settings, declared, overrides, reminders, ramadan, context] = await Promise.all([
    loadPlanVersions(),
    loadNotificationSettings(),
    loadDeclaredStatuses(),
    loadOverrides(),
    loadReminders(),
    loadRamadanPeriods(),
    loadRamadanContext(),
  ]);
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('notifications.channel'),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  // The confirmation request may be weeks away: it is one notification, so it is not kept to the horizon.
  const first = [
    ...notificationsBetween(versions, now, settings, HORIZON_DAYS, declared, overrides, context ?? undefined).map((n) => ({
      at: n.at,
      ...fastContent(n),
    })),
    ...ramadanConfirmationNotifications(ramadan, now).map(({ at, start }) => ({
      at,
      title: t('notifications.confirmRamadan'),
      body: t('notifications.confirmRamadanBody', { date: longDay(start) }),
    })),
  ];
  const others = reminderNotifications(reminders, versions, now, HORIZON_DAYS, declared, overrides, context ?? undefined).map(
    ({ at, label, when }: ReminderNotification) => ({ at, title: label, body: t(REMINDER_WHEN[when]) }),
  );
  for (const n of [...first, ...others.slice(0, Math.max(0, MAX_SCHEDULED - first.length))]) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL_ID },
    });
  }
}

let queue = Promise.resolve();
/** Reschedules every notification. Calls run one after the other so they never interleave. */
export function rescheduleNotifications() {
  queue = queue.then(reschedule).catch((e) => console.warn('Notifications not rescheduled', e));
}

let asked: Promise<unknown> | undefined;
/** Shows the system notification prompt once per launch, when the app may still ask. */
export const askForNotificationsOnce = () =>
  (asked ??= Notifications.requestPermissionsAsync().catch((e) => console.warn('Permission prompt failed', e)));

export type Permissions = { notifications: boolean; exactAlarms: boolean };

async function getPermissions(): Promise<Permissions> {
  await askForNotificationsOnce();
  const [notifications, exactAlarms] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getExactAlarmPermissionsAsync(),
  ]);
  return { notifications: notifications.granted, exactAlarms: exactAlarms.granted };
}

/** Asks for the first missing permission, through system settings when the app may no longer ask. */
async function requestMissingPermission() {
  const notifications = await Notifications.getPermissionsAsync();
  if (!notifications.granted) {
    await (notifications.canAskAgain ? Notifications.requestPermissionsAsync() : Linking.openSettings());
  } else if (!(await Notifications.getExactAlarmPermissionsAsync()).granted) {
    await Notifications.requestExactAlarmPermissionsAsync(); // Opens the system settings screen.
  }
}

/** Current permissions, refreshed each time the app comes back to the foreground (e.g. from system settings). */
export function usePermissions() {
  const [permissions, setPermissions] = useState<Permissions>();
  const refresh = useCallback(() => getPermissions().then(setPermissions), []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);
  const request = useCallback(async () => {
    await requestMissingPermission();
    await refresh();
    rescheduleNotifications(); // Alarms scheduled without the exact alarm permission are approximate.
  }, [refresh]);
  return { permissions, request };
}
