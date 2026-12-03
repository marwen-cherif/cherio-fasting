import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { syncLanguage, t } from '../i18n';
import { askForNotificationsOnce, rescheduleNotifications } from '../notifications';
import { useBackgroundSync } from '../sync';
import { Menu, useColors } from '../ui';

const appName = 'Cherio Fasting';

export default function RootLayout() {
  // Android can change the app's language while it runs: the screens are remounted to show it.
  const [language, setLanguage] = useState(0);
  // Reschedule on every opening, which also moves the rolling horizon forward and follows the language.
  useEffect(() => {
    askForNotificationsOnce().then(rescheduleNotifications);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (syncLanguage()) setLanguage((n) => n + 1);
      rescheduleNotifications();
    });
    return () => sub.remove();
  }, []);
  useBackgroundSync();
  const c = useColors();
  const menu = () => (
    <Menu
      title={appName}
      items={[
        { href: '/calendar', label: t('screens.calendar') },
        { href: '/stats', label: t('screens.stats') },
        { href: '/stages', label: t('screens.stages') },
        { href: '/reminders', label: t('screens.reminders') },
        { href: '/settings', label: t('screens.settings') },
      ]}
    />
  );

  return (
    <>
      <Stack
        key={language}
        screenOptions={{
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: appName, headerLeft: menu }} />
        <Stack.Screen name="settings" options={{ title: t('screens.settings') }} />
        <Stack.Screen name="fast/[id]" options={{ title: t('screens.editFast') }} />
        <Stack.Screen name="finished/[id]" options={{ title: t('screens.finished') }} />
        <Stack.Screen name="calendar" options={{ title: t('screens.calendar') }} />
        <Stack.Screen name="day/[date]" options={{ title: t('screens.day') }} />
        <Stack.Screen name="stages" options={{ title: t('screens.stages') }} />
        <Stack.Screen name="stats" options={{ title: t('screens.stats') }} />
        <Stack.Screen name="reminders" options={{ title: t('screens.reminders') }} />
        <Stack.Screen name="reminder/[id]" options={{ title: t('screens.reminder') }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
