import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Cherio Fasting' }} />
        <Stack.Screen name="plan" options={{ title: 'Mon Plan' }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
