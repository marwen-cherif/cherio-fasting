import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PROTOCOLS, type ProtocolId } from '../engine/protocols';
import { clock, parseClock } from '../format';
import { rescheduleNotifications } from '../notifications';
import { savePlan } from '../storage/plans';
import { usePlanVersions } from '../usePlanVersions';

// Monday first, as on a French calendar. Values are JS weekdays (0 = Sunday).
const WEEKDAYS = [
  { day: 1, short: 'L', name: 'lundi' },
  { day: 2, short: 'M', name: 'mardi' },
  { day: 3, short: 'M', name: 'mercredi' },
  { day: 4, short: 'J', name: 'jeudi' },
  { day: 5, short: 'V', name: 'vendredi' },
  { day: 6, short: 'S', name: 'samedi' },
  { day: 0, short: 'D', name: 'dimanche' },
];

export default function PlanScreen() {
  const versions = usePlanVersions();
  const [protocol, setProtocol] = useState<ProtocolId>('omad');
  const [customHours, setCustomHours] = useState('8');
  const [start, setStart] = useState('19:00');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [saving, setSaving] = useState(false);

  // Prefill with the latest saved Plan (including one that has not taken effect yet).
  const latest = versions?.at(-1);
  useEffect(() => {
    if (!latest) return;
    setProtocol(latest.protocol);
    setCustomHours(String(latest.plan.eatingWindowMinutes / 60));
    setStart(clock(latest.plan.eatingWindowStart));
    setDays(latest.plan.days);
  }, [latest]);

  if (!versions) return <ActivityIndicator style={styles.screen} />;

  const preset = PROTOCOLS.find((p) => p.id === protocol)!;
  const eatingWindowMinutes = preset.eatingWindowMinutes ?? Math.round(Number(customHours.replace(',', '.')) * 60);
  const eatingWindowStart = parseClock(start);
  const errors = [
    !eatingWindowStart && "L'heure doit être au format 19:00.",
    !(eatingWindowMinutes >= 30 && eatingWindowMinutes <= 23 * 60) &&
      "L'Eating window doit durer entre 0,5 et 23 heures.",
  ].filter(Boolean) as string[];

  const toggleDay = (day: number) =>
    setDays((d) => (d.includes(day) ? d.filter((x) => x !== day) : [...d, day]));

  const save = async () => {
    if (errors.length || !eatingWindowStart) return;
    setSaving(true);
    try {
      await savePlan(protocol, { eatingWindowStart, eatingWindowMinutes, days });
      rescheduleNotifications();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert("Le Plan n'a pas pu être enregistré", String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.heading}>Protocol</Text>
      <View style={styles.row}>
        {PROTOCOLS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setProtocol(p.id)}
            style={[styles.chip, protocol === p.id && styles.chipOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: protocol === p.id }}
          >
            <Text style={[styles.chipText, protocol === p.id && styles.chipTextOn]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      {protocol === 'custom' && (
        <>
          <Text style={styles.label}>Durée de l'Eating window (heures)</Text>
          <TextInput
            style={styles.input}
            value={customHours}
            onChangeText={setCustomHours}
            keyboardType="decimal-pad"
            accessibilityLabel="Durée de l'Eating window en heures"
          />
        </>
      )}

      <Text style={styles.heading}>Début de l'Eating window</Text>
      <TextInput
        style={styles.input}
        value={start}
        onChangeText={setStart}
        keyboardType="numbers-and-punctuation"
        placeholder="19:00"
        accessibilityLabel="Heure de début de l'Eating window"
      />
      <Text style={styles.label}>
        Fast de {Math.round(((24 * 60 - eatingWindowMinutes) / 60) * 10) / 10} h, Eating window de{' '}
        {Math.round((eatingWindowMinutes / 60) * 10) / 10} h.
      </Text>

      <Text style={styles.heading}>Jours de Fast</Text>
      <Text style={styles.label}>Un Fast compte pour le jour où il se termine.</Text>
      <View style={styles.row}>
        {WEEKDAYS.map((w) => (
          <Pressable
            key={w.day}
            onPress={() => toggleDay(w.day)}
            style={[styles.day, days.includes(w.day) && styles.chipOn]}
            accessibilityRole="checkbox"
            accessibilityLabel={w.name}
            accessibilityState={{ checked: days.includes(w.day) }}
          >
            <Text style={[styles.chipText, days.includes(w.day) && styles.chipTextOn]}>{w.short}</Text>
          </Pressable>
        ))}
      </View>

      {errors.map((e) => (
        <Text key={e} style={styles.error}>
          {e}
        </Text>
      ))}
      <Text style={styles.label}>
        Le Fast en cours n'est pas modifié : un nouveau Plan s'applique à partir du prochain Fast.
      </Text>
      <Pressable
        onPress={save}
        disabled={saving || errors.length > 0}
        style={[styles.button, (saving || errors.length > 0) && styles.buttonOff]}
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
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#999', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  day: { borderWidth: 1, borderColor: '#999', borderRadius: 20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: '#222', borderColor: '#222' },
  chipText: { fontSize: 16, color: '#222' },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 18 },
  error: { color: '#b00020', fontSize: 14 },
  button: { marginTop: 16, backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonOff: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
