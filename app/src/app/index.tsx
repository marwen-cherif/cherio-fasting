import { Link } from 'expo-router';
import { useMemo } from 'react';
import { Alert } from 'react-native';
import { currentState, currentStreak, declaredFor, fastStartingNow, latestStartedFast } from '../engine/schedule';
import { EditFastLink } from '../EditFastLink';
import { FastStatusCard } from '../FastStatusCard';
import { duration } from '../format';
import { errorText, t } from '../i18n';
import { PermissionsWarning } from '../PermissionsWarning';
import { rescheduleNotifications } from '../notifications';
import { loadOverrides, saveOverride } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadDeclaredStatuses } from '../storage/statuses';
import { Button, Counter, DateTime, Link as TextLink, Loading, ProgressBar, Screen, space, Text } from '../ui';
import { usePlanVersions } from '../usePlanVersions';
import { useNow } from '../useNow';
import { useStored } from '../useStored';

export default function Home() {
  const versions = usePlanVersions();
  const [declared, reloadDeclared] = useStored(loadDeclaredStatuses);
  const [overrides, reloadOverrides] = useStored(loadOverrides);
  const [ramadanContext] = useStored(loadRamadanContext);
  const ramadan = ramadanContext ?? undefined;
  const now = useNow();
  // The streak walks back through the history: once a minute is enough, not every tick.
  const minute = Math.floor(now.getTime() / 60_000);
  const streak = useMemo(
    () => versions && declared && overrides && currentStreak(versions, new Date(minute * 60_000), declared, overrides, ramadan),
    [versions, declared, overrides, ramadan, minute],
  );
  if (!versions || !declared || !overrides || ramadanContext === undefined) return <Loading />;

  const state = currentState(versions, now, declared, overrides, ramadan);
  const latest = latestStartedFast(versions, now, overrides, ramadan);
  // The state at the end of the Fast in progress gives the Fast after it.
  const after = state.kind === 'fasting' ? currentState(versions, state.fast.end, declared, overrides, ramadan) : undefined;
  const pending = versions.find((v) => v.effectiveFrom > now);
  // The Eating window opened when the latest Fast ended, or when it was broken.
  const mine = latest && declaredFor(latest, declared);
  const eatingSince = latest && (mine?.status === 'broken' ? mine.brokenAt : latest.end);

  // When the user starts fasting before the planned time: the next Fast starts now.
  const startNow = async () => {
    const result = fastStartingNow(versions, new Date(), declared, overrides, ramadan);
    if ('error' in result) return Alert.alert(t('home.cantStart'), errorText(result.error));
    try {
      await saveOverride(result.override);
      rescheduleNotifications();
      reloadOverrides();
    } catch (e) {
      Alert.alert(t('common.fastNotSaved'), String(e));
    }
  };

  return (
    <Screen centered>
      <PermissionsWarning />
      {state.kind === 'fasting' && (
        <>
          <Counter label={t('home.fasting')} tone="fast" ms={state.remainingMs} accessibilityLabel={t('home.timeLeft', { duration: duration(state.remainingMs) })} />
          <Text variant="muted">{t('home.leftElapsed', { duration: duration(state.elapsedMs) })}</Text>
          <ProgressBar start={state.fast.start} end={state.fast.end} now={now} tone="fast" />
          <EditFastLink fast={state.fast} label={t('home.editThisFast')} />
          {after?.kind === 'eating' && <EditFastLink fast={after.nextFast} label={t('home.editFollowingFast')} />}
        </>
      )}
      {state.kind === 'eating' && (
        <>
          <Counter
            label={t('home.eatingWindow')}
            tone="eating"
            ms={state.untilNextFastMs}
            accessibilityLabel={t('home.nextFastIn', { duration: duration(state.untilNextFastMs) })}
          />
          <Text variant="muted">{t('home.untilNextFast')}</Text>
          {eatingSince && eatingSince <= now ? (
            <ProgressBar start={eatingSince} end={state.nextFast.start} now={now} tone="eating" />
          ) : (
            <DateTime date={state.nextFast.start} end={state.nextFast.end} now={now} />
          )}
          <Button label={t('home.startNow')} variant="secondary" onPress={startNow} />
          <EditFastLink fast={state.nextFast} label={t('home.editNextFast')} />
        </>
      )}
      {state.kind === 'none' && (
        <Text variant="label" style={{ textAlign: 'center' }}>
          {versions.length === 0 ? t('home.noPlan') : t('home.noFast')}
        </Text>
      )}

      {versions.length > 0 && streak !== undefined && (
        <Text variant="muted">{t('home.streak', { count: streak })}</Text>
      )}

      {latest && <FastStatusCard key={latest.plannedStart.getTime()} fast={latest} declared={declared} now={now} onChange={reloadDeclared} />}

      {pending && (
        <Text variant="muted">
          {t('home.newPlanFrom')} <DateTime date={pending.effectiveFrom} now={now} />
        </Text>
      )}

      <Link href="/plan" asChild>
        <Button label={versions.length === 0 ? t('home.setUpPlan') : t('home.editPlan')} style={{ marginTop: space[8] }} />
      </Link>
      <TextLink href="/history">{t('screens.history')}</TextLink>
      <TextLink href="/stats">{t('screens.stats')}</TextLink>
      <TextLink href="/reminders">{t('screens.reminders')}</TextLink>
      <TextLink href="/settings">{t('screens.settings')}</TextLink>
    </Screen>
  );
}
