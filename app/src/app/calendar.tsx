import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { hoursByDay, streaks } from '../engine/fasts';
import { dayOf } from '../engine/ramadan';
import { HOUR_MS } from '../engine/stages';
import { hm, locale, longDay, t } from '../i18n';
import { loadFasts } from '../storage/fasts';
import { loadGoalHours } from '../storage/settings';
import { Card, Loading, radius, Screen, space, Text, touchMin, type, useColors } from '../ui';
import { useStored } from '../useStored';

// Monday first, in both languages; 1 January 2024 was a Monday.
const weekdays = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(locale(), { weekday: 'narrow' }));

/** Month by month: the hours fasted each day, against the goal, with the Streak and the month's total. */
export default function CalendarScreen() {
  const [fasts] = useStored(loadFasts);
  const [goal] = useStored(loadGoalHours);
  const c = useColors();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const byDay = useMemo(() => fasts && hoursByDay(fasts), [fasts]);
  if (!fasts || !byDay || goal === undefined) return <Loading />;

  const now = new Date();
  const { current, best } = streaks(fasts, goal, now);
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1));
  const monthMs = days.reduce((sum, d) => sum + (byDay.get(dayOf(d)) ?? 0), 0);
  const leading = (month.getDay() + 6) % 7; // Monday first.
  const title = month.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <Screen scroll>
      <View style={styles.tiles}>
        <Card style={styles.tile}>
          <Text variant="small">{t('calendar.currentStreak')}</Text>
          <Text variant="title">{t('calendar.days', { count: current })}</Text>
        </Card>
        <Card style={styles.tile}>
          <Text variant="small">{t('calendar.bestStreak')}</Text>
          <Text variant="title">{t('calendar.days', { count: best })}</Text>
        </Card>
      </View>

      <View style={styles.header}>
        <Pressable onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel={t('calendar.previousMonth')} style={styles.nav}>
          <RNText style={[type.icon, { color: c.text }]}>‹</RNText>
        </Pressable>
        <Text variant="title" style={styles.title}>
          {title}
        </Text>
        <Pressable onPress={() => move(1)} accessibilityRole="button" accessibilityLabel={t('calendar.nextMonth')} style={styles.nav}>
          <RNText style={[type.icon, { color: c.text }]}>›</RNText>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {weekdays().map((w, i) => (
          <Text key={i} variant="small" style={[styles.cell, styles.weekday]}>
            {w}
          </Text>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <View key={`blank-${i}`} style={styles.cell} />
        ))}
        {days.map((d) => {
          const key = dayOf(d);
          const ms = byDay.get(key) ?? 0;
          const reached = ms >= goal * HOUR_MS;
          const today = key === dayOf(now);
          const date = `${longDay(d)}${today ? `, ${t('calendar.today')}` : ''}`;
          return (
            <View key={key} style={styles.cell}>
              <Pressable
                onPress={() => router.push({ pathname: '/day/[date]', params: { date: key } })}
                style={[
                  styles.day,
                  reached && { backgroundColor: c.accent, borderColor: c.accent },
                  ms > 0 && !reached && { borderColor: c.borderStrong, borderStyle: 'dashed' },
                  // Today keeps the colour of its state: only the border gets thicker.
                  today && { borderWidth: 2, borderColor: reached ? c.accent : ms > 0 ? c.borderStrong : c.text },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t('calendar.dayA11y', { date, hours: ms > 0 ? hm(ms) : t('calendar.noFast') })}
              >
                <RNText style={[type.small, { color: reached ? c.onAccent : c.text }]}>{d.getDate()}</RNText>
                <RNText style={[styles.hours, { color: reached ? c.onAccent : c.textMuted }]}>
                  {ms > 0 ? t('common.hShort', { h: Math.floor(ms / HOUR_MS) }) : '–'}
                </RNText>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: c.accent }]} />
          <Text variant="small">{t('calendar.reached')}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { borderWidth: 1, borderStyle: 'dashed', borderColor: c.borderStrong }]} />
          <Text variant="small">{t('calendar.below')}</Text>
        </View>
      </View>
      <Text variant="muted">{t('calendar.monthTotal', { duration: hm(monthMs) })}</Text>
      <Text variant="small">{t('calendar.countsForEndDay')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: space[3] },
  tile: { flex: 1, gap: space[1] },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { textTransform: 'capitalize' },
  nav: { paddingHorizontal: space[4], paddingVertical: space[2], minWidth: touchMin, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 0.8, padding: 2 },
  weekday: { textAlign: 'center', aspectRatio: undefined, paddingVertical: 6 },
  day: { flex: 1, borderRadius: radius.sm, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  hours: { ...type.small, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', gap: space[4], justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: radius.sm },
});
