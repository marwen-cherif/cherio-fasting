import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { periodStats, type Period } from '../engine/fasts';
import { dateOf, dayOf, lastDay } from '../engine/ramadan';
import { HOUR_MS } from '../engine/stages';
import { ramadanSummaries } from '../engine/stats';
import { hm, locale, relativeDay, t } from '../i18n';
import { loadFasts } from '../storage/fasts';
import { loadDeclaredStatuses } from '../storage/statuses';
import { loadOverrides } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadGoalHours } from '../storage/settings';
import { Card, Chip, Loading, radius, Row, Screen, space, Text, useColors } from '../ui';
import { useStored } from '../useStored';

const CHART_HEIGHT = 140;
/** A day without fasting still shows a sliver, so the row of bars reads as a chart. */
const MIN_BAR_HEIGHT = 2;
/** Room above the goal line, in hours, for the line's label. */
const HEADROOM_HOURS = 4;
const PERIODS: { period: Period; label: 'stats.period7' | 'stats.period30' | 'stats.periodAll' }[] = [
  { period: 7, label: 'stats.period7' },
  { period: 30, label: 'stats.period30' },
  { period: 'all', label: 'stats.periodAll' },
];

/** Hours fasted per day (or per day of each week) as bars, with a line at the goal. */
// shortcut: "All" draws one bar per week of the whole history, which thins out past a year; group by month then.
function Chart({ bars, goal, weekly }: { bars: { day: string; ms: number }[]; goal: number; weekly: boolean }) {
  const c = useColors();
  const top = Math.max(goal + HEADROOM_HOURS, ...bars.map((b) => Math.ceil(b.ms / HOUR_MS)));
  const y = (hours: number) => (hours / top) * CHART_HEIGHT;
  const label = (day: string) =>
    weekly
      ? dateOf(day).toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' })
      : dateOf(day).toLocaleDateString(locale(), { weekday: 'narrow' });
  return (
    <View>
      <View style={[styles.chart, { height: CHART_HEIGHT }]}>
        <View style={[styles.goalLine, { bottom: y(goal), borderColor: c.borderStrong }]} />
        <Text variant="small" style={[styles.goalLabel, { bottom: y(goal) }]}>
          {t('stats.goalLine', { hours: goal })}
        </Text>
        {bars.map((b) => (
          <View key={b.day} style={styles.column} accessible accessibilityLabel={t('stats.barA11y', { day: relativeDay(dateOf(b.day), new Date()), hours: hm(b.ms) })}>
            {!weekly && b.ms > 0 && <Text variant="small">{Math.floor(b.ms / HOUR_MS)}</Text>}
            <View style={[styles.bar, { height: Math.max(MIN_BAR_HEIGHT, y(b.ms / HOUR_MS)), backgroundColor: b.ms >= goal * HOUR_MS ? c.accent : c.border }]} />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {bars.map((b) => (
          <Text key={b.day} variant="small" style={styles.column}>
            {label(b.day)}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** The figures of the last 7 days, 30 days or everything, and a summary of each Ramadan. */
export default function StatsScreen() {
  const [fasts] = useStored(loadFasts);
  const [goal] = useStored(loadGoalHours);
  const [declared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
  const [ramadan] = useStored(loadRamadanContext);
  const [period, setPeriod] = useState<Period>(7);
  const stats = useMemo(() => fasts && goal !== undefined && periodStats(fasts, period, goal, new Date()), [fasts, goal, period]);
  const ramadans = useMemo(() => {
    if (!declared || !overrides || ramadan === undefined) return undefined;
    return { today: dayOf(new Date()), list: ramadan ? ramadanSummaries(ramadan, new Date(), declared, overrides) : [] };
  }, [declared, overrides, ramadan]);
  if (!stats || goal === undefined || !ramadans) return <Loading />;

  return (
    <Screen scroll>
      <Row>
        {PERIODS.map((p) => (
          <Chip key={p.label} label={t(p.label)} role="radio" selected={period === p.period} onPress={() => setPeriod(p.period)} />
        ))}
      </Row>

      {stats.count === 0 ? (
        <Text variant="muted">{t('stats.noFast')}</Text>
      ) : (
        <>
          <View style={styles.tiles}>
            <Card style={styles.tile}>
              <Text variant="small">{t('stats.total')}</Text>
              <Text variant="title">{hm(stats.totalMs)}</Text>
              <Text variant="small">{t('stats.fasts', { count: stats.count })}</Text>
            </Card>
            <Card style={styles.tile}>
              <Text variant="small">{t('stats.average')}</Text>
              <Text variant="title">{hm(stats.averageMs)}</Text>
            </Card>
          </View>
          <View style={styles.tiles}>
            <Card style={styles.tile}>
              <Text variant="small">{t('stats.longest')}</Text>
              <Text variant="title">{stats.longest && hm(stats.longest.end.getTime() - stats.longest.start.getTime())}</Text>
              {stats.longest && <Text variant="small">{t('stats.longestOn', { date: relativeDay(stats.longest.end, new Date()) })}</Text>}
            </Card>
            <Card style={styles.tile}>
              <Text variant="small">{t('stats.goalDays', { reached: stats.goalDays, days: stats.days })}</Text>
            </Card>
          </View>
          <Text variant="label">{period === 7 ? t('stats.perDay') : t('stats.perWeek')}</Text>
          <Chart bars={stats.bars} goal={goal} weekly={period !== 7} />
        </>
      )}

      <Text variant="heading">{t('stats.ramadans')}</Text>
      {ramadans.list.length === 0 && <Text variant="muted">{t('stats.noRamadan')}</Text>}
      {ramadans.list.map(({ period: p, completed, broken, skipped }) => (
        <Card key={p.hijriYear}>
          <Text variant="strong">
            {t('stats.ramadanTitle', { hijriYear: p.hijriYear, year: p.start.slice(0, 4) })}
            {lastDay(p) >= ramadans.today ? t('stats.inProgress') : ''}
          </Text>
          <Text>{t('stats.ramadanSummary', { completed, broken, skipped, days: p.days })}</Text>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: space[3] },
  tile: { flex: 1, gap: space[1] },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: space[1], marginTop: space[3] },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed' },
  goalLabel: { position: 'absolute', right: 0 },
  column: { flex: 1, alignItems: 'center', textAlign: 'center' },
  bar: { alignSelf: 'stretch', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
  labels: { flexDirection: 'row', gap: space[1], marginTop: space[1] },
});
