import { Link, router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { ramadanPeriodOn } from '../engine/ramadan';
import type { Reminder } from '../engine/reminders';
import { clock, hours } from '../format';
import { rescheduleNotifications } from '../notifications';
import { loadRamadanContext } from '../storage/ramadan';
import { loadReminders, saveReminder } from '../storage/reminders';
import { Button, Card, Loading, Screen, space, Text, touchMin, useColors } from '../ui';
import { useStored } from '../useStored';

const summary = (r: Reminder) =>
  `${'every' in r ? `Toutes les ${hours(r.every.minutes)} h` : r.times.map(clock).join(', ')} · pendant ${
    r.period === 'fast' ? 'le Fast' : "l'Eating window"
  }`;

/** The Reminders, with a switch to pause each one. */
export default function RemindersScreen() {
  const [reminders, reload] = useStored(loadReminders);
  // `null` without a position: the notifications then follow the Plan, so the screen says nothing.
  const [ramadan] = useStored(loadRamadanContext);
  const c = useColors();
  if (!reminders) return <Loading />;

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
    <Screen scroll>
      {ramadan && ramadanPeriodOn(ramadan.periods, new Date()) && (
        <Card>
          <Text variant="strong" style={{ color: c.ramadan }}>
            Mode Ramadan actif
          </Text>
          <Text variant="small">Les Reminders « pendant le Fast » sonnent entre l'Iftar et le Suhoor.</Text>
        </Card>
      )}
      {reminders.length === 0 && <Text variant="small">Aucun Reminder pour le moment.</Text>}
      {reminders.map((r) => (
        <View key={r.id} style={styles.row}>
          <Pressable
            style={styles.item}
            onPress={() => router.push({ pathname: '/reminder/[id]', params: { id: r.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Modifier ${r.label}`}
          >
            <Text variant="strong" style={r.paused && { color: c.textMuted }}>
              {r.label}
            </Text>
            <Text variant="small">{r.paused ? 'En pause' : summary(r)}</Text>
          </Pressable>
          <Switch
            value={!r.paused}
            onValueChange={(on) => setPaused(r, !on)}
            trackColor={{ true: c.accent, false: c.borderStrong }}
            thumbColor={c.surface}
            accessibilityLabel={`${r.label} actif`}
          />
        </View>
      ))}
      <Link href={{ pathname: '/reminder/[id]', params: { id: 'new' } }} asChild>
        <Button label="Ajouter un Reminder" style={{ marginTop: space[2] }} />
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  item: { flex: 1, gap: space[1], minHeight: touchMin, justifyContent: 'center' },
});
