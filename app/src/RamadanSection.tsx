// Settings section: the next Ramadan period, proposed from Umm al-Qura, that the user confirms or moves by a day.
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { dateOf, lastDay, nextRamadan, shiftRamadan, type RamadanPeriod, type Shift } from './engine/ramadan';
import { longDay } from './format';
import { rescheduleNotifications } from './notifications';
import { confirmRamadanPeriod, loadRamadanPeriods } from './storage/ramadan';

const SHIFTS: { shift: Shift; label: string }[] = [
  { shift: -1, label: 'Un jour plus tôt' },
  { shift: 0, label: 'Date proposée' },
  { shift: 1, label: 'Un jour plus tard' },
];
const LENGTHS = [29, 30] as const;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Remount it (with a new `key`) to read the stored dates again, e.g. after an import. */
export function RamadanSection() {
  const [loaded, setLoaded] = useState<{ proposal?: RamadanPeriod; confirmed?: RamadanPeriod }>();
  const [shift, setShift] = useState<Shift>(0);
  const [days, setDays] = useState<29 | 30>(30);

  useEffect(() => {
    loadRamadanPeriods().then((all) => {
      const proposal = nextRamadan(new Date(), all);
      const confirmed = all.find((p) => p.hijriYear === proposal?.hijriYear);
      setLoaded({ proposal, confirmed });
      if (proposal) setDays(confirmed?.days ?? proposal.days);
      if (proposal && confirmed) setShift(Math.max(-1, Math.min(1, daysBetween(proposal.start, confirmed.start))) as Shift);
    });
  }, []);

  if (!loaded) return null;
  const { proposal, confirmed } = loaded;
  if (!proposal) return <Text style={styles.hint}>Aucune date de Ramadan connue pour les années à venir.</Text>;

  // A shift of one day with the proposed length is always allowed: it moves the end by one day too.
  const chosen = shiftRamadan(proposal, shift, days) ?? shiftRamadan(proposal, shift, proposal.days)!;
  const unchanged = confirmed?.start === chosen.start && confirmed.days === chosen.days;
  const pickShift = (s: Shift) => {
    setShift(s);
    if (!shiftRamadan(proposal, s, days)) setDays(proposal.days);
  };
  const confirm = async () => {
    try {
      await confirmRamadanPeriod(chosen);
      setLoaded({ proposal, confirmed: chosen });
      rescheduleNotifications();
    } catch (e) {
      Alert.alert("Les dates n'ont pas pu être enregistrées", String(e));
    }
  };
  const chip = (on: boolean, label: string, onPress: () => void, disabled = false) => (
    <Pressable
      key={label}
      onPress={onPress}
      disabled={disabled}
      style={[styles.chip, on && styles.chipOn, disabled && styles.buttonOff]}
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.section}>
      <Text style={styles.hint}>
        Ramadan {proposal.hijriYear} proposé d'après le calendrier Umm al-Qura : du {longDay(dateOf(proposal.start))} au{' '}
        {longDay(dateOf(lastDay(proposal)))} ({proposal.days} jours). Décale le début ou la fin d'un jour pour suivre l'annonce officielle.
      </Text>
      <Text style={styles.label}>Début</Text>
      <View style={styles.row}>{SHIFTS.map((s) => chip(shift === s.shift, s.label, () => pickShift(s.shift)))}</View>
      <Text style={styles.label}>Durée</Text>
      <View style={styles.row}>{LENGTHS.map((n) => chip(chosen.days === n, `${n} jours`, () => setDays(n), !shiftRamadan(proposal, shift, n)))}</View>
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
