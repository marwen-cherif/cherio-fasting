import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { currentState, type Plan } from './src/engine/schedule';

// shortcut: hard-coded OMAD Plan, replaced by the saved Plan in #3.
const PLAN: Plan = { eatingWindowStart: { hour: 19, minute: 0 }, eatingWindowMinutes: 60 };

const pad = (n: number) => String(n).padStart(2, '0');
const duration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function App() {
  const state = currentState(PLAN, useNow());

  return (
    <View style={styles.container}>
      {state.kind === 'fasting' ? (
        <>
          <Text style={styles.label}>Fast en cours</Text>
          <Text style={styles.big} accessibilityLabel={`Temps restant ${duration(state.remainingMs)}`}>
            {duration(state.remainingMs)}
          </Text>
          <Text style={styles.sub}>restant · fin à {clock(state.fast.end)}</Text>
          <Text style={styles.sub}>écoulé {duration(state.elapsedMs)}</Text>
        </>
      ) : (
        <>
          <Text style={styles.label}>Eating window</Text>
          <Text style={styles.big} accessibilityLabel={`Prochain Fast dans ${duration(state.untilNextFastMs)}`}>
            {duration(state.untilNextFastMs)}
          </Text>
          <Text style={styles.sub}>avant le prochain Fast à {clock(state.nextFast.start)}</Text>
        </>
      )}
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontSize: 18, color: '#555' },
  big: { fontSize: 56, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 16, color: '#555' },
});
