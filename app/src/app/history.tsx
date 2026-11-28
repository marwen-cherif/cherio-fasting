import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { monthDays, type FastStatus } from '../engine/schedule';
import { fastHref } from '../EditFastLink';
import { STATUS_LABELS } from '../FastStatusCard';
import { loadOverrides } from '../storage/overrides';
import { loadDeclaredStatuses } from '../storage/statuses';
import { usePlanVersions } from '../usePlanVersions';
import { useStored } from '../useStored';

const COLORS: Record<FastStatus, { backgroundColor: string; borderColor: string; color: string }> = {
  completed: { backgroundColor: '#2e7d32', borderColor: '#2e7d32', color: '#fff' },
  broken: { backgroundColor: '#c62828', borderColor: '#c62828', color: '#fff' },
  skipped: { backgroundColor: '#9e9e9e', borderColor: '#9e9e9e', color: '#fff' },
  inProgress: { backgroundColor: '#fff', borderColor: '#222', color: '#222' },
  planned: { backgroundColor: '#fff', borderColor: '#bbb', color: '#555' },
};
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Month-by-month calendar: each day has the colour of the status of the Fast that ends that day. */
export default function HistoryScreen() {
  const versions = usePlanVersions();
  const [declared] = useStored(loadDeclaredStatuses);
  const [overrides] = useStored(loadOverrides);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  if (!versions || !declared || !overrides) return <ActivityIndicator style={styles.screen} />;

  const now = new Date();
  const days = monthDays(versions, month.getFullYear(), month.getMonth(), now, declared, overrides);
  const leading = (month.getDay() + 6) % 7; // Monday first, as on a French calendar.
  const title = month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel="Mois précédent" style={styles.nav}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <Pressable onPress={() => move(1)} accessibilityRole="button" accessibilityLabel="Mois suivant" style={styles.nav}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={[styles.cell, styles.weekday]}>
            {w}
          </Text>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <View key={`blank-${i}`} style={styles.cell} />
        ))}
        {days.map(({ day, fast, status }) => {
          const label = `${day} ${title} : ${status ? STATUS_LABELS[status] : 'pas de Fast'}`;
          return (
            <View key={day} style={styles.cell}>
              <Pressable
                disabled={!fast}
                onPress={() => fast && router.push(fastHref(fast))}
                style={[styles.day, status && { backgroundColor: COLORS[status].backgroundColor, borderColor: COLORS[status].borderColor }]}
                accessibilityRole={fast ? 'button' : 'text'}
                accessibilityLabel={label}
              >
                <Text style={[styles.dayText, status && { color: COLORS[status].color }]}>{day}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        {(['completed', 'broken', 'skipped'] as const).map((s) => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: COLORS[s].backgroundColor }]} />
            <Text style={styles.legendText}>{STATUS_LABELS[s]}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 16, backgroundColor: '#fff', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '600', textTransform: 'capitalize' },
  nav: { paddingHorizontal: 16, paddingVertical: 8 },
  navText: { fontSize: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  weekday: { textAlign: 'center', color: '#555', aspectRatio: undefined, paddingVertical: 6 },
  day: { flex: 1, borderRadius: 999, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 15, color: '#999' },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  legendText: { fontSize: 14, color: '#555' },
});
