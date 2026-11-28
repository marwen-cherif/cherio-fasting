// Settings section: the next Ramadan period, proposed from Umm al-Qura, that the user confirms or moves by a day.
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { dateOf, lastDay, nextRamadan, shiftRamadan, type RamadanPeriod, type Shift } from './engine/ramadan';
import { longDay } from './format';
import { rescheduleNotifications } from './notifications';
import { confirmRamadanPeriod, loadRamadanPeriods } from './storage/ramadan';
import { loadPrayerSettings } from './storage/settings';
import { Button, Chip, Row, space, Text } from './ui';

const SHIFTS: { shift: Shift; label: string }[] = [
  { shift: -1, label: 'Un jour plus tôt' },
  { shift: 0, label: 'Date proposée' },
  { shift: 1, label: 'Un jour plus tard' },
];
const LENGTHS = [29, 30] as const;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Remount it (with a new `key`) to read the stored dates again, e.g. after an import. */
export function RamadanSection() {
  const [loaded, setLoaded] = useState<{ proposal?: RamadanPeriod; confirmed?: RamadanPeriod; hasPlace?: boolean }>();
  const [shift, setShift] = useState<Shift>(0);
  const [days, setDays] = useState<29 | 30>(30);

  useEffect(() => {
    Promise.all([loadRamadanPeriods(), loadPrayerSettings()]).then(([all, prayer]) => {
      const proposal = nextRamadan(new Date(), all);
      const confirmed = all.find((p) => p.hijriYear === proposal?.hijriYear);
      setLoaded({ proposal, confirmed, hasPlace: !!prayer.place });
      if (proposal) setDays(confirmed?.days ?? proposal.days);
      if (proposal && confirmed) setShift(Math.max(-1, Math.min(1, daysBetween(proposal.start, confirmed.start))) as Shift);
    });
  }, []);

  if (!loaded) return null;
  const { proposal, confirmed, hasPlace } = loaded;
  if (!proposal) return <Text variant="small">Aucune date de Ramadan connue pour les années à venir.</Text>;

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
      setLoaded({ proposal, confirmed: chosen, hasPlace });
      rescheduleNotifications();
    } catch (e) {
      Alert.alert("Les dates n'ont pas pu être enregistrées", String(e));
    }
  };
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="small">
        Ramadan {proposal.hijriYear} proposé d'après le calendrier Umm al-Qura : du {longDay(dateOf(proposal.start))} au{' '}
        {longDay(dateOf(lastDay(proposal)))} ({proposal.days} jours). Décale le début ou la fin d'un jour pour suivre l'annonce
        officielle.
      </Text>
      <Text variant="label">Début</Text>
      <Row>
        {SHIFTS.map((s) => (
          <Chip key={s.shift} label={s.label} selected={shift === s.shift} onPress={() => pickShift(s.shift)} role="radio" />
        ))}
      </Row>
      <Text variant="label">Durée</Text>
      <Row>
        {/* Only the lengths that move the end by at most one day. */}
        {LENGTHS.filter((n) => shiftRamadan(proposal, shift, n)).map((n) => (
          <Chip key={n} label={`${n} jours`} selected={chosen.days === n} onPress={() => setDays(n)} role="radio" />
        ))}
      </Row>
      <Text>
        Du {longDay(dateOf(chosen.start))} au {longDay(dateOf(lastDay(chosen)))}.{' '}
        {confirmed ? (unchanged ? 'Confirmée.' : 'Pas encore enregistrée.') : 'À confirmer.'}
      </Text>
      {confirmed && !hasPlace && (
        <Text variant="small">
          Choisis ta ville dans « Horaires de prière » : sans position, les Fasts de Ramadan ne peuvent pas être calculés, et le
          Plan continue.
        </Text>
      )}
      <Button label="Confirmer ces dates" variant="secondary" onPress={confirm} disabled={unchanged} />
    </View>
  );
}
