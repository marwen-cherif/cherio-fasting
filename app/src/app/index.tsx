import { Link } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { currentState, currentStreak, latestStartedFast } from '../engine/schedule';
import { EditFastLink } from '../EditFastLink';
import { FastStatusCard } from '../FastStatusCard';
import { dayAndClock, duration } from '../format';
import { PermissionsWarning } from '../PermissionsWarning';
import { loadOverrides } from '../storage/overrides';
import { loadDeclaredStatuses } from '../storage/statuses';
import { usePlanVersions } from '../usePlanVersions';
import { useNow } from '../useNow';
import { useStored } from '../useStored';

export default function Home() {
  const versions = usePlanVersions();
  const [declared, reloadDeclared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
  const now = useNow();
  // The streak walks back through the history: once a minute is enough, not every tick.
  const minute = Math.floor(now.getTime() / 60_000);
  const streak = useMemo(
    () => versions && declared && overrides && currentStreak(versions, new Date(minute * 60_000), declared, overrides),
    [versions, declared, overrides, minute],
  );
  if (!versions || !declared || !overrides) return <ActivityIndicator style={styles.container} />;

  const state = currentState(versions, now, declared, overrides);
  const latest = latestStartedFast(versions, now, overrides);
  // The state at the end of the Fast in progress gives the Fast after it.
  const after = state.kind === 'fasting' ? currentState(versions, state.fast.end, declared, overrides) : undefined;
  const pending = versions.find((v) => v.effectiveFrom > now);

  return (
    <View style={styles.container}>
      <PermissionsWarning />
      {state.kind === 'fasting' && (
        <>
          <Text style={styles.label}>Fast en cours</Text>
          <Text style={styles.big} accessibilityLabel={`Temps restant ${duration(state.remainingMs)}`}>
            {duration(state.remainingMs)}
          </Text>
          <Text style={styles.sub}>restant · fin {dayAndClock(state.fast.end)}</Text>
          <Text style={styles.sub}>écoulé {duration(state.elapsedMs)}</Text>
          <EditFastLink fast={state.fast} label="Modifier ce Fast" />
          {after?.kind === 'eating' && <EditFastLink fast={after.nextFast} label="Modifier le Fast suivant" />}
        </>
      )}
      {state.kind === 'eating' && (
        <>
          <Text style={styles.label}>Eating window</Text>
          <Text style={styles.big} accessibilityLabel={`Prochain Fast dans ${duration(state.untilNextFastMs)}`}>
            {duration(state.untilNextFastMs)}
          </Text>
          <Text style={styles.sub}>avant le prochain Fast</Text>
          <Text style={styles.sub}>
            {dayAndClock(state.nextFast.start)} → {dayAndClock(state.nextFast.end)}
          </Text>
          <EditFastLink fast={state.nextFast} label="Modifier ce Fast" />
        </>
      )}
      {state.kind === 'none' && (
        <Text style={styles.label}>
          {versions.length === 0 ? 'Aucun Plan pour le moment.' : 'Aucun Fast prévu : choisis au moins un jour.'}
        </Text>
      )}

      {versions.length > 0 && streak !== undefined && (
        <Text style={styles.sub}>
          Série : {streak} Fast{streak > 1 ? 's' : ''} Completed d'affilée
        </Text>
      )}

      {latest && <FastStatusCard key={latest.plannedStart.getTime()} fast={latest} declared={declared} now={now} onChange={reloadDeclared} />}

      {pending && <Text style={styles.sub}>Nouveau Plan à partir de {dayAndClock(pending.effectiveFrom)}</Text>}

      <Link href="/plan" asChild>
        <Pressable style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>{versions.length === 0 ? 'Configurer mon Plan' : 'Modifier mon Plan'}</Text>
        </Pressable>
      </Link>
      <Link href="/history" style={styles.link}>
        Historique
      </Link>
      <Link href="/reminders" style={styles.link}>
        Reminders
      </Link>
      <Link href="/settings" style={styles.link}>
        Réglages
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  label: { fontSize: 18, color: '#555', textAlign: 'center' },
  big: { fontSize: 56, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 16, color: '#555', textAlign: 'center' },
  button: { marginTop: 32, backgroundColor: '#222', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { marginTop: 8, fontSize: 16, color: '#222', textDecorationLine: 'underline' },
});
