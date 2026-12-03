import { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { fastError, homeState, hoursByDay, streaks } from '../engine/fasts';
import { dayOf } from '../engine/ramadan';
import { errorText, hm, t } from '../i18n';
import { PermissionsWarning } from '../PermissionsWarning';
import { StageCard } from '../StageCard';
import { StopSheet } from '../StopSheet';
import { loadFasts, newFast, saveFast } from '../storage/fasts';
import { loadGoalHours } from '../storage/settings';
import { Button, Card, Counter, DateTime, Link, Loading, pickDateTime, Screen, space, Text } from '../ui';
import { useNow } from '../useNow';
import { useStored } from '../useStored';

/** Home, in one of three states: no fast yet, Eating window since the last fast, or a fast in progress. */
export default function Home() {
  const [fasts, reload] = useStored(loadFasts);
  const [goal] = useStored(loadGoalHours);
  const [stopping, setStopping] = useState(false);
  const now = useNow();
  // The streak and the day's hours go through the whole history: once a minute is enough, not every tick.
  const minute = Math.floor(now.getTime() / 60_000);
  const day = useMemo(() => {
    if (!fasts || goal === undefined) return undefined;
    const at = new Date(minute * 60_000);
    return { streak: streaks(fasts, goal, at).current, todayMs: hoursByDay(fasts).get(dayOf(at)) ?? 0 };
  }, [fasts, goal, minute]);
  if (!fasts || !day) return <Loading />;

  const state = homeState(fasts, now);

  const start = async (at: Date) => {
    const fast = newFast(at);
    const error = fastError(fasts, fast, new Date());
    if (error) return Alert.alert(t('home.cantStart'), errorText(error));
    try {
      await saveFast(fast);
      reload();
    } catch (e) {
      Alert.alert(t('common.fastNotSaved'), String(e));
    }
  };

  const startButtons = (
    <>
      <Button label={t('home.start')} onPress={() => start(new Date())} style={{ alignSelf: 'stretch', marginTop: space[6] }} />
      <Button label={t('home.startedEarlier')} variant="secondary" onPress={() => pickDateTime(new Date(), start, new Date())} style={{ alignSelf: 'stretch' }} />
    </>
  );
  const streak = <Text variant="muted">{t('home.streak', { count: day.streak })}</Text>;

  return (
    <Screen centered>
      <PermissionsWarning />
      {state.kind === 'none' && (
        <>
          <Text variant="title">{t('home.noFast')}</Text>
          <Text variant="muted" style={{ textAlign: 'center' }}>
            {t('home.startHint')}
          </Text>
          {startButtons}
          <Text variant="small" style={{ textAlign: 'center', marginTop: space[4] }}>
            {t('home.explain')}
          </Text>
        </>
      )}

      {state.kind === 'eating' && (
        <>
          <Counter
            label={t('home.eatingWindow')}
            tone="eating"
            ms={now.getTime() - state.last.end.getTime()}
            accessibilityLabel={t('home.eatingA11y', { duration: hm(now.getTime() - state.last.end.getTime()) })}
          />
          <Card style={{ marginTop: space[4] }}>
            <Text variant="label">{t('home.lastFast')}</Text>
            <Text variant="title">{hm(state.last.end.getTime() - state.last.start.getTime())}</Text>
            <DateTime date={state.last.start} end={state.last.end} now={now} />
          </Card>
          {streak}
          <Text variant="muted">{t('home.today', { duration: hm(day.todayMs) })}</Text>
          {startButtons}
        </>
      )}

      {state.kind === 'fasting' && (
        <>
          <Counter
            label={t('home.fasting')}
            tone="fast"
            ms={now.getTime() - state.fast.start.getTime()}
            accessibilityLabel={t('home.fastingA11y', { duration: hm(now.getTime() - state.fast.start.getTime()) })}
          />
          <Text variant="muted">
            {t('home.since')} <DateTime date={state.fast.start} now={now} />
          </Text>
          <Link href={{ pathname: '/fast/[id]', params: { id: state.fast.id } }}>{t('home.editStart')}</Link>
          <StageCard elapsedMs={now.getTime() - state.fast.start.getTime()} />
          {streak}
          <Button label={t('home.stop')} onPress={() => setStopping(true)} style={{ alignSelf: 'stretch', marginTop: space[4] }} />
          {stopping && (
            <StopSheet
              fast={state.fast}
              fasts={fasts}
              onClose={() => {
                setStopping(false);
                reload();
              }}
            />
          )}
        </>
      )}
    </Screen>
  );
}
