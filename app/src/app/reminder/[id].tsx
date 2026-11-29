import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import type { Reminder } from '../../engine/reminders';
import { clock, parseClock } from '../../format';
import { hours as hoursText, t } from '../../i18n';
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
        <Text>{t('reminders.gone')}</Text>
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
    !label.trim() && t('reminders.labelError'),
    kind === 'every' && !(minutes >= 15 && minutes <= 24 * 60) && t('reminders.intervalError', { min: hoursText(15), max: hoursText(24 * 60) }),
    kind === 'times' && parsedTimes.some((p) => !p) && t('reminders.timesError'),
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
      kind === 'every' ? { ...base, every: { minutes } } : { ...base, times: parsedTimes.filter((p) => p !== undefined) };
    run(() => saveReminder(next), t('reminders.notSaved'));
  };

  const remove = () =>
    Alert.alert(t('reminders.deleteConfirm'), reminder.label, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => run(() => deleteReminder(reminder.id), t('reminders.notDeleted')) },
    ]);

  return (
    <Screen scroll>
      <Text variant="heading">{t('reminders.label')}</Text>
      <Field value={label} onChangeText={setLabel} placeholder={t('reminders.labelPlaceholder')} accessibilityLabel={t('reminders.labelA11y')} />

      <Text variant="heading">{t('reminders.when')}</Text>
      <Choice
        options={[
          ['fast', t('reminders.duringFast')],
          ['eating', t('reminders.duringEating')],
        ]}
        value={period}
        onChange={setPeriod}
      />

      <Text variant="heading">{t('reminders.howOften')}</Text>
      <Choice
        options={[
          ['every', t('reminders.everyXHours')],
          ['times', t('reminders.setTimes')],
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'every' ? (
        <Field value={hours} onChangeText={setHours} keyboardType="decimal-pad" accessibilityLabel={t('reminders.intervalA11y')} />
      ) : (
        <Field value={times} onChangeText={setTimes} keyboardType="numbers-and-punctuation" accessibilityLabel={t('reminders.timesA11y')} />
      )}

      {errors.map((e) => (
        <Text key={e} variant="error">
          {e}
        </Text>
      ))}
      <Button
        label={saving ? t('common.saving') : t('common.save')}
        onPress={save}
        disabled={saving || errors.length > 0}
        style={{ marginTop: space[4] }}
      />
      {reminder.id !== '' && (
        <Button variant="danger" label={t('common.delete')} onPress={remove} disabled={saving} />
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
