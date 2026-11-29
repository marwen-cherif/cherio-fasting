import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { monthDays } from '../engine/schedule';
import { fastHref } from '../EditFastLink';
import { statusLabel } from '../FastStatusCard';
import { locale, t } from '../i18n';
import { loadOverrides } from '../storage/overrides';
import { loadRamadanContext } from '../storage/ramadan';
import { loadDeclaredStatuses } from '../storage/statuses';
import { usePlanVersions } from '../usePlanVersions';
import { Loading, radius, Screen, space, statusColors, Text, type, useColors } from '../ui';
import { useStored } from '../useStored';

// Monday first, in both languages; 1 January 2024 was a Monday.
const weekdays = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(locale(), { weekday: 'narrow' }));

/** Month-by-month calendar: each day has the colour of the status of the Fast that ends that day. */
export default function HistoryScreen() {
  const versions = usePlanVersions();
  const [declared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
  const [ramadan] = useStored(loadRamadanContext);
  const c = useColors();
  const colors = statusColors(c);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  if (!versions || !declared || !overrides || ramadan === undefined) return <Loading />;

  const now = new Date();
  const days = monthDays(versions, month.getFullYear(), month.getMonth(), now, declared, overrides, ramadan ?? undefined);
  const leading = (month.getDay() + 6) % 7; // Monday first.
  const title = month.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  const isThisMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Pressable onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel={t('history.previousMonth')} style={styles.nav}>
          <RNText style={[styles.navText, { color: c.text }]}>‹</RNText>
        </Pressable>
        <Text variant="title" style={styles.title}>
          {title}
        </Text>
        <Pressable onPress={() => move(1)} accessibilityRole="button" accessibilityLabel={t('history.nextMonth')} style={styles.nav}>
          <RNText style={[styles.navText, { color: c.text }]}>›</RNText>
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
        {days.map(({ day, fast, status }) => {
          const today = isThisMonth && day === now.getDate();
          const label = t('history.dayA11y', {
            day,
            month: `${title}${today ? `, ${t('history.today')}` : ''}`,
            status: `${status ? statusLabel(status) : t('history.noFast')}${fast?.ramadan ? ', Ramadan' : ''}`,
          });
          return (
            <View key={day} style={[styles.cell, today && { borderWidth: 2, borderColor: c.text, borderRadius: radius.pill }]}>
              <Pressable
                disabled={!fast}
                onPress={() => fast && router.push(fastHref(fast))}
                style={[styles.day, status && { backgroundColor: colors[status].fill, borderColor: colors[status].border }]}
                accessibilityRole={fast ? 'button' : 'text'}
                accessibilityLabel={label}
              >
                <RNText style={[styles.dayText, { color: status ? colors[status].text : c.textMuted }]}>{day}</RNText>
                {/* ADR-0003: Ramadan is not a status, it is an ochre marker on top of it. */}
                {fast?.ramadan && <View style={[styles.marker, { backgroundColor: c.ramadan, borderColor: c.surface }]} />}
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        {(['completed', 'broken', 'skipped'] as const).map((s) => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: colors[s].fill }]} />
            <Text variant="small">{statusLabel(s)}</Text>
          </View>
        ))}
        <View style={styles.legendItem}>
          <View style={[styles.marker, styles.legendMarker, { backgroundColor: c.ramadan, borderColor: c.surface }]} />
          <Text variant="small">Ramadan</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { textTransform: 'capitalize' },
  nav: { paddingHorizontal: space[4], paddingVertical: space[2], minWidth: 48, alignItems: 'center' },
  navText: type.icon,
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  weekday: { textAlign: 'center', aspectRatio: undefined, paddingVertical: 6 },
  day: { flex: 1, borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dayText: { ...type.body, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', gap: space[4], justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: radius.pill },
  marker: { position: 'absolute', bottom: 3, width: 8, height: 8, borderRadius: radius.pill, borderWidth: 1 },
  legendMarker: { position: 'relative', bottom: 0 },
});
