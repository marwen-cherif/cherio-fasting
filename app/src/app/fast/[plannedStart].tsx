import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { fastAt, nearestClock, overrideError } from '../../engine/schedule';
import { FastStatusCard } from '../../FastStatusCard';
import { clock, dayAndClock, parseClock } from '../../format';
import { rescheduleNotifications } from '../../notifications';
import { loadOverrides, saveOverride } from '../../storage/overrides';
import { loadDeclaredStatuses } from '../../storage/statuses';
import { usePlanVersions } from '../../usePlanVersions';
import { useNow } from '../../useNow';
import { useStored } from '../../useStored';

/** Detail of one Fast: planned and real hours, status. Changing its hours never changes the Plan. */
export default function FastScreen() {
  const plannedStart = new Date(Number(useLocalSearchParams<{ plannedStart: string }>().plannedStart));
  const versions = usePlanVersions();
  const [overrides] = useStored(loadOverrides);
  const [declared, reloadDeclared] = useStored(loadDeclaredStatuses);
  // Undefined until edited: the inputs then show the current hours of the Fast.
  const [startText, setStart] = useState<string>();
  const [endText, setEnd] = useState<string>();
  const [saving, setSaving] = useState(false);
  const now = useNow();

  const planned = versions && fastAt(versions, plannedStart);
  const fast = versions && overrides && fastAt(versions, plannedStart, overrides);

  if (!versions || !overrides || !declared) return <ActivityIndicator style={styles.screen} />;
  if (!planned || !fast) return <Text style={styles.screen}>Ce Fast n'existe plus dans le Plan.</Text>;
  const [start, end] = [startText ?? clock(fast.start), endText ?? clock(fast.end)];

  // Times of day land within 12 hours of the planned ones, so a Fast can move past midnight.
  const [startTime, endTime] = [parseClock(start), parseClock(end)];
  const changed = startTime &&
    endTime && { plannedStart, start: nearestClock(planned.start, startTime), end: nearestClock(planned.end, endTime) };
  const error = changed ? overrideError(versions, overrides, changed, declared) : "L'heure doit être au format 19:00.";

  const save = async () => {
    if (!changed || error) return;
    setSaving(true);
    try {
      await saveOverride(changed);
      rescheduleNotifications();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert("Le Fast n'a pas pu être enregistré", String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <FastStatusCard fast={fast} declared={declared} now={now} onChange={reloadDeclared} linkToDetail={false} />

      <Text style={styles.heading}>Heures prévues</Text>
      <Text style={styles.label}>
        {dayAndClock(planned.start)} → {dayAndClock(planned.end)}, par le Plan, qui ne change pas.
      </Text>

      <Text style={styles.heading}>Heures réelles : début</Text>
      <TextInput style={styles.input} value={start} onChangeText={setStart} keyboardType="numbers-and-punctuation" accessibilityLabel="Heure de début du Fast" />
      {changed && <Text style={styles.label}>{dayAndClock(changed.start)}</Text>}

      <Text style={styles.heading}>Heures réelles : fin</Text>
      <TextInput style={styles.input} value={end} onChangeText={setEnd} keyboardType="numbers-and-punctuation" accessibilityLabel="Heure de fin du Fast" />
      {changed && <Text style={styles.label}>{dayAndClock(changed.end)}</Text>}

      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable
        onPress={save}
        disabled={saving || !!error}
        style={[styles.button, (saving || !!error) && styles.buttonOff]}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12, backgroundColor: '#fff', flexGrow: 1 },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  label: { fontSize: 14, color: '#555' },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 18 },
  error: { color: '#b00020', fontSize: 14 },
  button: { marginTop: 16, backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonOff: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
