import { useMemo } from 'react';
import { dayOf, lastDay } from '../engine/ramadan';
import { durationStats, ramadanSummaries } from '../engine/stats';
import { hours, t } from '../i18n';
import { loadOverrides } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadDeclaredStatuses } from '../storage/statuses';
import { Card, Loading, Screen, Text } from '../ui';
import { usePlanVersions } from '../usePlanVersions';
import { useStored } from '../useStored';

const PERIOD_LABELS = { 7: 'stats.last7', 30: 'stats.last30', 365: 'stats.lastYear' } as const;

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
          <Text variant="label">{t(PERIOD_LABELS[days])}</Text>
          <Text variant="strong">{t('stats.average', { hours: hours(averageMs / 60_000) })}</Text>
          <Text>{t('stats.total', { hours: hours(totalMs / 60_000) })}</Text>
          <Text variant="small">{t('stats.counted', { count })}</Text>
        </Card>
      ))}

      <Text variant="heading">{t('stats.ramadans')}</Text>
      {stats.ramadans.length === 0 && (
        <Text variant="muted">{t('stats.noRamadan')}</Text>
      )}
      {stats.ramadans.map(({ period, completed, broken, skipped }) => (
        <Card key={period.hijriYear}>
          <Text variant="strong">
            {t('stats.ramadanTitle', { hijriYear: period.hijriYear, year: period.start.slice(0, 4) })}
            {lastDay(period) >= stats.today ? t('stats.inProgress') : ''}
          </Text>
          <Text>{t('stats.ramadanSummary', { completed, broken, skipped, days: period.days })}</Text>
        </Card>
      ))}
    </Screen>
  );
}
