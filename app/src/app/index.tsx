import { Link } from 'expo-router';
import { useMemo } from 'react';
import { currentState, currentStreak, declaredFor, latestStartedFast } from '../engine/schedule';
import { EditFastLink } from '../EditFastLink';
import { FastStatusCard } from '../FastStatusCard';
import { duration } from '../format';
import { PermissionsWarning } from '../PermissionsWarning';
import { loadOverrides } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadDeclaredStatuses } from '../storage/statuses';
import { Button, Counter, DateTime, Link as TextLink, Loading, ProgressBar, Screen, space, Text } from '../ui';
import { usePlanVersions } from '../usePlanVersions';
import { useNow } from '../useNow';
import { useStored } from '../useStored';

export default function Home() {
  const versions = usePlanVersions();
  const [declared, reloadDeclared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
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

  return (
    <Screen centered>
      <PermissionsWarning />
      {state.kind === 'fasting' && (
        <>
          <Counter label="Fast en cours" tone="fast" ms={state.remainingMs} accessibilityLabel={`Temps restant ${duration(state.remainingMs)}`} />
          <Text variant="muted">restant · écoulé {duration(state.elapsedMs)}</Text>
          <ProgressBar start={state.fast.start} end={state.fast.end} now={now} tone="fast" />
          <EditFastLink fast={state.fast} label="Modifier ce Fast" />
          {after?.kind === 'eating' && <EditFastLink fast={after.nextFast} label="Modifier le Fast suivant" />}
        </>
      )}
      {state.kind === 'eating' && (
        <>
          <Counter
            label="Eating window"
            tone="eating"
            ms={state.untilNextFastMs}
            accessibilityLabel={`Prochain Fast dans ${duration(state.untilNextFastMs)}`}
          />
          <Text variant="muted">avant le prochain Fast</Text>
          {eatingSince && eatingSince <= now ? (
            <ProgressBar start={eatingSince} end={state.nextFast.start} now={now} tone="eating" />
          ) : (
            <DateTime date={state.nextFast.start} end={state.nextFast.end} now={now} />
          )}
          <EditFastLink fast={state.nextFast} label="Modifier ce Fast" />
        </>
      )}
      {state.kind === 'none' && (
        <Text variant="label" style={{ textAlign: 'center' }}>
          {versions.length === 0 ? 'Aucun Plan pour le moment.' : 'Aucun Fast prévu : choisis au moins un jour.'}
        </Text>
      )}

      {versions.length > 0 && streak !== undefined && (
        <Text variant="muted">
          Série : {streak} Fast{streak > 1 ? 's' : ''} Completed d'affilée
        </Text>
      )}

      {latest && <FastStatusCard key={latest.plannedStart.getTime()} fast={latest} declared={declared} now={now} onChange={reloadDeclared} />}

      {pending && (
        <Text variant="muted">
          Nouveau Plan à partir de <DateTime date={pending.effectiveFrom} now={now} />
        </Text>
      )}

      <Link href="/plan" asChild>
        <Button label={versions.length === 0 ? 'Configurer mon Plan' : 'Modifier mon Plan'} style={{ marginTop: space[8] }} />
      </Link>
      <TextLink href="/history">Historique</TextLink>
      <TextLink href="/stats">Statistiques</TextLink>
      <TextLink href="/reminders">Reminders</TextLink>
      <TextLink href="/settings">Réglages</TextLink>
    </Screen>
  );
}
