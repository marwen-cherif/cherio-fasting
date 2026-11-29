import { Link, router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { ramadanPeriodOn } from '../engine/ramadan';
import type { Reminder } from '../engine/reminders';
import { clock } from '../format';
import { hours, t } from '../i18n';
import { rescheduleNotifications } from '../notifications';
import { loadRamadanContext } from '../storage/ramadan';
import { loadReminders, saveReminder } from '../storage/reminders';
import { Button, Card, Loading, Screen, space, Text, touchMin, useColors } from '../ui';
import { useStored } from '../useStored';

const summary = (r: Reminder) => {
  const when = 'every' in r ? t('reminders.every', { hours: hours(r.every.minutes) }) : r.times.map(clock).join(', ');
  return r.period === 'fast' ? t('reminders.summaryFast', { when }) : t('reminders.summaryEating', { when });
};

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
      Alert.alert(t('reminders.notSaved'), String(e));
    }
    reload();
  };

  return (
    <Screen scroll>
      {ramadan && ramadanPeriodOn(ramadan.periods, new Date()) && (
        <Card>
          <Text variant="strong" style={{ color: c.ramadan }}>
            {t('reminders.ramadanMode')}
          </Text>
          <Text variant="small">{t('reminders.ramadanNight')}</Text>
        </Card>
      )}
      {reminders.length === 0 && <Text variant="small">{t('reminders.none')}</Text>}
      {reminders.map((r) => (
        <View key={r.id} style={styles.row}>
          <Pressable
            style={styles.item}
            onPress={() => router.push({ pathname: '/reminder/[id]', params: { id: r.id } })}
            accessibilityRole="button"
            accessibilityLabel={t('reminders.editA11y', { label: r.label })}
          >
            <Text variant="strong" style={r.paused && { color: c.textMuted }}>
              {r.label}
            </Text>
            <Text variant="small">{r.paused ? t('reminders.paused') : summary(r)}</Text>
          </Pressable>
          <Switch
            value={!r.paused}
            onValueChange={(on) => setPaused(r, !on)}
            trackColor={{ true: c.accent, false: c.borderStrong }}
            thumbColor={c.surface}
            accessibilityLabel={t('reminders.onA11y', { label: r.label })}
          />
        </View>
      ))}
      <Link href={{ pathname: '/reminder/[id]', params: { id: 'new' } }} asChild>
        <Button label={t('reminders.add')} style={{ marginTop: space[2] }} />
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  item: { flex: 1, gap: space[1], minHeight: touchMin, justifyContent: 'center' },
});
