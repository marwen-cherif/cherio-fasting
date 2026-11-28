// Settings section: the next Ramadan period, proposed from Umm al-Qura, that the user confirms or moves by a day.
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { dateOf, lastDay, nextRamadan, shiftRamadan, type RamadanPeriod } from './engine/ramadan';
import { longDay } from './format';
import { rescheduleNotifications } from './notifications';
import { confirmRamadanPeriod, loadRamadanPeriods } from './storage/ramadan';

type Shift = -1 | 0 | 1;
const SHIFTS: { shift: Shift; label: string }[] = [
  { shift: -1, label: 'Un jour plus tôt' },
  { shift: 0, label: 'Date proposée' },
  { shift: 1, label: 'Un jour plus tard' },
];
const LENGTHS = [29, 30] as const;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function RamadanSection() {
  const [proposal] = useState(() => nextRamadan(new Date()));
  const [confirmed, setConfirmed] = useState<RamadanPeriod>();
  const [shift, setShift] = useState<Shift>(0);
  const [days, setDays] = useState(proposal?.days ?? 30);

  useEffect(() => {
    if (!proposal) return;
    loadRamadanPeriods().then((all) => {
      const mine = all.find((p) => p.hijriYear === proposal.hijriYear);
      if (!mine) return;
      setConfirmed(mine);
      setShift(Math.max(-1, Math.min(1, daysBetween(proposal.start, mine.start))) as Shift);
      setDays(mine.days);
    });
  }, [proposal]);

  if (!proposal) return <Text style={styles.hint}>Aucune date de Ramadan connue pour les années à venir.</Text>;

  const chosen = shiftRamadan(proposal, shift, days);
  const unchanged = confirmed?.start === chosen.start && confirmed.days === chosen.days;
  const confirm = async () => {
    try {
      await confirmRamadanPeriod(chosen);
      setConfirmed(chosen);
      rescheduleNotifications();
    } catch (e) {
      Alert.alert("Les dates n'ont pas pu être enregistrées", String(e));
    }
  };
  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.section}>
      <Text style={styles.hint}>
        Ramadan {proposal.hijriYear} proposé d'après le calendrier Umm al-Qura : du {longDay(dateOf(proposal.start))} au{' '}
        {longDay(dateOf(lastDay(proposal)))} ({proposal.days} jours). Décale d'un jour pour suivre l'annonce officielle.
      </Text>
      <Text style={styles.label}>Début</Text>
      <View style={styles.row}>{SHIFTS.map((s) => chip(shift === s.shift, s.label, () => setShift(s.shift)))}</View>
      <Text style={styles.label}>Durée</Text>
      <View style={styles.row}>{LENGTHS.map((n) => chip(days === n, `${n} jours`, () => setDays(n)))}</View>
      <Text style={styles.summary}>
        Du {longDay(dateOf(chosen.start))} au {longDay(dateOf(lastDay(chosen)))}.{' '}
        {confirmed ? (unchanged ? 'Confirmée.' : 'Pas encore enregistrée.') : 'À confirmer.'}
      </Text>
      <Pressable
        onPress={confirm}
        disabled={unchanged}
        style={[styles.button, unchanged && styles.buttonOff]}
        accessibilityRole="button"
        accessibilityState={{ disabled: unchanged }}
      >
        <Text style={styles.buttonText}>Confirmer ces dates</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  hint: { fontSize: 14, color: '#555' },
  label: { fontSize: 14, color: '#555' },
  summary: { fontSize: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#999', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  chipOn: { backgroundColor: '#222', borderColor: '#222' },
  chipText: { fontSize: 16, color: '#222' },
  chipTextOn: { color: '#fff' },
  button: { backgroundColor: '#222', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonOff: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
