import { Link, router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { Reminder } from '../engine/reminders';
import { clock, hours } from '../format';
import { rescheduleNotifications } from '../notifications';
import { loadReminders, saveReminder } from '../storage/reminders';
import { useStored } from '../useStored';

const summary = (r: Reminder) =>
  `${'every' in r ? `Toutes les ${hours(r.every.minutes)} h` : r.times.map(clock).join(', ')} · pendant ${
    r.period === 'fast' ? 'le Fast' : "l'Eating window"
  }`;

/** The Reminders, with a switch to pause each one. */
export default function RemindersScreen() {
  const [reminders, reload] = useStored(loadReminders);
  if (!reminders) return <ActivityIndicator style={styles.screen} />;

  const setPaused = async (r: Reminder, paused: boolean) => {
    try {
      await saveReminder({ ...r, paused });
      rescheduleNotifications();
    } catch (e) {
      Alert.alert("Le Reminder n'a pas pu être enregistré", String(e));
    }
    reload();
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {reminders.length === 0 && <Text style={styles.hint}>Aucun Reminder pour le moment.</Text>}
      {reminders.map((r) => (
        <View key={r.id} style={styles.row}>
          <Pressable
            style={styles.item}
            onPress={() => router.push({ pathname: '/reminder/[id]', params: { id: r.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Modifier ${r.label}`}
          >
            <Text style={[styles.label, r.paused && styles.paused]}>{r.label}</Text>
            <Text style={styles.hint}>{r.paused ? 'En pause' : summary(r)}</Text>
          </Pressable>
          <Switch value={!r.paused} onValueChange={(on) => setPaused(r, !on)} accessibilityLabel={`${r.label} actif`} />
        </View>
      ))}
      <Link href={{ pathname: '/reminder/[id]', params: { id: 'new' } }} asChild>
        <Pressable style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>Ajouter un Reminder</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 16, backgroundColor: '#fff', flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  item: { flex: 1, gap: 2 },
  label: { fontSize: 16, fontWeight: '600' },
  paused: { color: '#999' },
  hint: { fontSize: 14, color: '#555' },
  button: { marginTop: 8, backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
