import { Link as RouterLink, Stack, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';
import { ended, hoursByDay } from '../../engine/fasts';
import { dateOf, dayOf } from '../../engine/ramadan';
import { HOUR_MS, stageAt } from '../../engine/stages';
import { hm, longDay, t } from '../../i18n';
import { deleteFast, loadFasts } from '../../storage/fasts';
import { loadGoalHours } from '../../storage/settings';
import { Button, Card, DateTime, Link, Loading, Row, Screen, Text } from '../../ui';
import { useStored } from '../../useStored';

/** One day of the Calendar: its hours against the goal, and the fasts that ended that day. */
export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const [fasts, reload] = useStored(loadFasts);
  const [goal] = useStored(loadGoalHours);
  if (!fasts || goal === undefined) return <Loading />;

  const ms = hoursByDay(fasts).get(date) ?? 0;
  const goalMs = goal * HOUR_MS;
  const mine = ended(fasts).filter((f) => dayOf(f.end) === date);
  const now = new Date();

  const remove = (id: string) =>
    Alert.alert(t('fast.deleteConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteFast(id);
            reload();
          } catch (e) {
            Alert.alert(t('fast.notDeleted'), String(e));
          }
        },
      },
    ]);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: longDay(dateOf(date)) }} />
      <Text variant="label">{t('day.fasted')}</Text>
      <Text variant="title">{hm(ms)}</Text>
      <Text variant="muted">
        {ms >= goalMs ? t('day.goalReached', { hours: goal }) : t('day.goalMissing', { duration: hm(goalMs - ms), hours: goal })}
      </Text>

      <Text variant="heading">{t('day.fasts')}</Text>
      {mine.length === 0 && <Text variant="small">{t('day.none')}</Text>}
      {mine.map((f) => {
        const stage = stageAt(f.end.getTime() - f.start.getTime());
        return (
          <Card key={f.id}>
            <Text variant="strong">{hm(f.end.getTime() - f.start.getTime())}</Text>
            <DateTime date={f.start} end={f.end} now={now} />
            {stage && <Text variant="small">{t('stage.reachedName', { name: t(`stage.${stage.key}`) })}</Text>}
            <Row>
              <RouterLink href={{ pathname: '/fast/[id]', params: { id: f.id } }} asChild>
                <Button label={t('day.edit')} variant="secondary" small />
              </RouterLink>
              <Button label={t('common.delete')} variant="danger" small onPress={() => remove(f.id)} />
            </Row>
          </Card>
        );
      })}
      <Link href={{ pathname: '/fast/[id]', params: { id: 'new', day: date } }}>{t('day.add')}</Link>
    </Screen>
  );
}
