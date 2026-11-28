import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import type { Reminder } from '../../engine/reminders';
import { clock, hours as hoursText, parseClock } from '../../format';
import { rescheduleNotifications } from '../../notifications';
import { deleteReminder, loadReminders, saveReminder } from '../../storage/reminders';
import { Button, Chip, Field, Loading, Row, Screen, space, Text } from '../../ui';
import { useStored } from '../../useStored';

const NEW: Reminder = { id: '', label: '', period: 'fast', paused: false, every: { minutes: 120 } };

/** Creates a Reminder (`id` is "new") or changes one. */
export default function ReminderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reminders] = useStored(loadReminders);
  if (!reminders) return <Loading />;
  const reminder = id === 'new' ? NEW : reminders.find((r) => r.id === id);
  if (!reminder)
    return (
      <Screen>
        <Text>Ce Reminder n'existe plus.</Text>
      </Screen>
    );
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
    <Screen scroll>
      <Text variant="heading">Libellé</Text>
      <Field value={label} onChangeText={setLabel} placeholder="Boire de l'eau" accessibilityLabel="Libellé du Reminder" />

      <Text variant="heading">Quand</Text>
      <Choice
        options={[
          ['fast', 'Pendant le Fast'],
          ['eating', "Pendant l'Eating window"],
        ]}
        value={period}
        onChange={setPeriod}
      />

      <Text variant="heading">Fréquence</Text>
      <Choice
        options={[
          ['every', 'Toutes les X heures'],
          ['times', 'À heures fixes'],
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'every' ? (
        <Field value={hours} onChangeText={setHours} keyboardType="decimal-pad" accessibilityLabel="Intervalle en heures" />
      ) : (
        <Field value={times} onChangeText={setTimes} keyboardType="numbers-and-punctuation" accessibilityLabel="Heures fixes, séparées par des virgules" />
      )}

      {errors.map((e) => (
        <Text key={e} variant="error">
          {e}
        </Text>
      ))}
      <Button
        label={saving ? 'Enregistrement…' : 'Enregistrer'}
        onPress={save}
        disabled={saving || errors.length > 0}
        style={{ marginTop: space[4] }}
      />
      {reminder.id !== '' && (
        <Button variant="danger" label="Supprimer" onPress={remove} disabled={saving} />
      )}
    </Screen>
  );
}

function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <Row>
      {options.map(([v, text]) => (
        <Chip key={v} label={text} selected={value === v} onPress={() => onChange(v)} role="radio" />
      ))}
    </Row>
  );
}
