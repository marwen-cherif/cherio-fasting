import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Reminder } from '../../engine/reminders';
import { clock, hours as hoursText, parseClock } from '../../format';
import { rescheduleNotifications } from '../../notifications';
import { deleteReminder, loadReminders, saveReminder } from '../../storage/reminders';
import { useStored } from '../../useStored';

const NEW: Reminder = { id: '', label: '', period: 'fast', paused: false, every: { minutes: 120 } };

/** Creates a Reminder (`id` is "new") or changes one. */
export default function ReminderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reminders] = useStored(loadReminders);
  if (!reminders) return <ActivityIndicator style={styles.screen} />;
  const reminder = id === 'new' ? NEW : reminders.find((r) => r.id === id);
  if (!reminder) return <Text style={styles.screen}>Ce Reminder n'existe plus.</Text>;
  return <ReminderForm reminder={reminder} />;
}

function ReminderForm({ reminder }: { reminder: Reminder }) {
  const [label, setLabel] = useState(reminder.label);
  const [period, setPeriod] = useState(reminder.period);
  const [kind, setKind] = useState<'every' | 'times'>('every' in reminder ? 'every' : 'times');
  const [hours, setHours] = useState('every' in reminder ? hoursText(reminder.every.minutes) : '2');
  const [times, setTimes] = useState('times' in reminder ? reminder.times.map(clock).join(', ') : '10:00, 15:00');
  const [saving, setSaving] = useState(false);

  const minutes = Math.round(Number(hours.replace(',', '.')) * 60);
  const parsedTimes = times.split(',').map((t) => parseClock(t));
  const errors = [
    !label.trim() && 'Donne un libellé au Reminder.',
    kind === 'every' && !(minutes >= 15 && minutes <= 24 * 60) && "L'intervalle doit être entre 0,25 et 24 heures.",
    kind === 'times' && parsedTimes.some((t) => !t) && 'Les heures doivent être au format 10:00, séparées par des virgules.',
  ].filter(Boolean) as string[];

  const run = async (change: () => Promise<void>, failure: string) => {
    setSaving(true);
    try {
      await change();
      rescheduleNotifications();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert(failure, String(e));
    }
  };

  const save = () => {
    if (errors.length) return;
    const base = { id: reminder.id, label: label.trim(), period, paused: reminder.paused };
    const next: Reminder =
      kind === 'every' ? { ...base, every: { minutes } } : { ...base, times: parsedTimes.filter((t) => t !== undefined) };
    run(() => saveReminder(next), "Le Reminder n'a pas pu être enregistré");
  };

  const remove = () =>
    Alert.alert('Supprimer ce Reminder ?', reminder.label, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => run(() => deleteReminder(reminder.id), "Le Reminder n'a pas pu être supprimé") },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.heading}>Libellé</Text>
      <TextInput style={styles.input} value={label} onChangeText={setLabel} placeholder="Boire de l'eau" accessibilityLabel="Libellé du Reminder" />

      <Text style={styles.heading}>Quand</Text>
      <Choice
        options={[
          ['fast', 'Pendant le Fast'],
          ['eating', "Pendant l'Eating window"],
        ]}
        value={period}
        onChange={setPeriod}
      />

      <Text style={styles.heading}>Fréquence</Text>
      <Choice
        options={[
          ['every', 'Toutes les X heures'],
          ['times', 'À heures fixes'],
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'every' ? (
        <TextInput style={styles.input} value={hours} onChangeText={setHours} keyboardType="decimal-pad" accessibilityLabel="Intervalle en heures" />
      ) : (
        <TextInput style={styles.input} value={times} onChangeText={setTimes} keyboardType="numbers-and-punctuation" accessibilityLabel="Heures fixes, séparées par des virgules" />
      )}

      {errors.map((e) => (
        <Text key={e} style={styles.error}>
          {e}
        </Text>
      ))}
      <Pressable onPress={save} disabled={saving || errors.length > 0} style={[styles.button, (saving || errors.length > 0) && styles.buttonOff]} accessibilityRole="button">
        <Text style={styles.buttonText}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Text>
      </Pressable>
      {reminder.id !== '' && (
        <Pressable onPress={remove} disabled={saving} style={styles.delete} accessibilityRole="button">
          <Text style={styles.deleteText}>Supprimer</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.row}>
      {options.map(([v, text]) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          style={[styles.chip, value === v && styles.chipOn]}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === v }}
        >
          <Text style={[styles.chipText, value === v && styles.chipTextOn]}>{text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12, backgroundColor: '#fff', flexGrow: 1 },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#999', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  chipOn: { backgroundColor: '#222', borderColor: '#222' },
  chipText: { fontSize: 16, color: '#222' },
  chipTextOn: { color: '#fff' },
  error: { color: '#b00020', fontSize: 14 },
  button: { marginTop: 16, backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonOff: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  delete: { padding: 16, alignItems: 'center' },
  deleteText: { color: '#b00020', fontSize: 16 },
});
