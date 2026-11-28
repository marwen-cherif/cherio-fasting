import { useMemo } from 'react';
import { dayOf, lastDay } from '../engine/ramadan';
import { durationStats, ramadanSummaries } from '../engine/stats';
import { hours } from '../format';
import { loadOverrides } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadDeclaredStatuses } from '../storage/statuses';
import { Card, Loading, Screen, Text } from '../ui';
import { usePlanVersions } from '../usePlanVersions';
import { useStored } from '../useStored';

const PERIOD_LABELS = { 7: '7 derniers jours', 30: '30 derniers jours', 365: 'Dernière année' };
const inHours = (ms: number) => `${hours(ms / 60_000)} h`;

/** The average and total hours of fasting over 7 days, 30 days and a year, and a summary of each Ramadan. */
export default function StatsScreen() {
  const versions = usePlanVersions();
  const [declared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
  const [ramadan] = useStored(loadRamadanContext);
  const stats = useMemo(() => {
    if (!versions || !declared || !overrides || ramadan === undefined) return undefined;
    const now = new Date();
    return {
      today: dayOf(now),
      durations: durationStats(versions, now, declared, overrides, ramadan ?? undefined),
      ramadans: ramadan ? ramadanSummaries(ramadan, now, declared, overrides) : [],
    };
  }, [versions, declared, overrides, ramadan]);
  if (!stats) return <Loading />;

  return (
    <Screen scroll>
      {stats.durations.map(({ days, count, totalMs, averageMs }) => (
        <Card key={days}>
          <Text variant="label">{PERIOD_LABELS[days]}</Text>
          <Text variant="strong">Durée moyenne : {inHours(averageMs)}</Text>
          <Text>Total : {inHours(totalMs)}</Text>
          <Text variant="small">
            {count} Fast{count > 1 ? 's' : ''} compté{count > 1 ? 's' : ''} (Completed ou Broken)
          </Text>
        </Card>
      ))}

      <Text variant="heading">Ramadans</Text>
      {stats.ramadans.length === 0 && (
        <Text variant="muted">Aucune Ramadan period commencée (il faut une période confirmée et une position).</Text>
      )}
      {stats.ramadans.map(({ period, completed, broken, skipped }) => (
        <Card key={period.hijriYear}>
          <Text variant="strong">
            Ramadan {period.hijriYear} ({period.start.slice(0, 4)}){lastDay(period) >= stats.today ? ', en cours' : ''}
          </Text>
          <Text>
            {completed} Completed · {broken} Broken · {skipped} Skipped, sur {period.days} jours
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
