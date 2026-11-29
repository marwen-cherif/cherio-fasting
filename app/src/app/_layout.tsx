import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { syncLanguage, t } from '../i18n';
import { askForNotificationsOnce, rescheduleNotifications } from '../notifications';
import { useBackgroundSync } from '../sync';
import { useColors } from '../ui';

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
        <Stack.Screen name="index" options={{ title: 'Cherio Fasting' }} />
        <Stack.Screen name="plan" options={{ title: t('screens.plan') }} />
        <Stack.Screen name="settings" options={{ title: t('screens.settings') }} />
        <Stack.Screen name="fast/[plannedStart]" options={{ title: t('screens.fast') }} />
        <Stack.Screen name="history" options={{ title: t('screens.history') }} />
        <Stack.Screen name="stats" options={{ title: t('screens.stats') }} />
        <Stack.Screen name="reminders" options={{ title: t('screens.reminders') }} />
        <Stack.Screen name="reminder/[id]" options={{ title: t('screens.reminder') }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
