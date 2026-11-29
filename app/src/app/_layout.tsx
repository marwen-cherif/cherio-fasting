import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { askForNotificationsOnce, rescheduleNotifications } from '../notifications';
import { useBackgroundSync } from '../sync';
import { useColors } from '../ui';

export default function RootLayout() {
  // Reschedule on every opening, which also moves the rolling horizon forward.
  useEffect(() => {
    askForNotificationsOnce().then(rescheduleNotifications);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && rescheduleNotifications());
    return () => sub.remove();
  }, []);
  useBackgroundSync();
  const c = useColors();

  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Cherio Fasting' }} />
        <Stack.Screen name="plan" options={{ title: 'Mon Plan' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
        <Stack.Screen name="fast/[plannedStart]" options={{ title: 'Fast' }} />
        <Stack.Screen name="history" options={{ title: 'Historique' }} />
        <Stack.Screen name="stats" options={{ title: 'Statistiques' }} />
        <Stack.Screen name="reminders" options={{ title: 'Reminders' }} />
        <Stack.Screen name="reminder/[id]" options={{ title: 'Reminder' }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
