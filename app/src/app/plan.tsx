import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { PROTOCOLS, type ProtocolId } from '../engine/protocols';
import { clock, parseClock } from '../format';
import { rescheduleNotifications } from '../notifications';
import { savePlan } from '../storage/plans';
import { Button, Chip, Field, Loading, Row, Screen, space, Text, TimeField } from '../ui';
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

  if (!versions) return <Loading />;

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
    <Screen scroll>
      <Text variant="heading">Protocol</Text>
      <Row>
        {PROTOCOLS.map((p) => (
          <Chip key={p.id} label={p.label} selected={protocol === p.id} onPress={() => setProtocol(p.id)} role="radio" />
        ))}
      </Row>
      {protocol === 'custom' && (
        <>
          <Text variant="small">Durée de l'Eating window (heures)</Text>
          <Field
            value={customHours}
            onChangeText={setCustomHours}
            keyboardType="decimal-pad"
            accessibilityLabel="Durée de l'Eating window en heures"
          />
        </>
      )}

      <Text variant="heading">Début de l'Eating window</Text>
      <TimeField value={start} onChange={setStart} accessibilityLabel="Heure de début de l'Eating window" />
      <Text variant="small">
        Fast de {Math.round(((24 * 60 - eatingWindowMinutes) / 60) * 10) / 10} h, Eating window de{' '}
        {Math.round((eatingWindowMinutes / 60) * 10) / 10} h.
      </Text>

      <Text variant="heading">Jours de Fast</Text>
      <Text variant="small">Un Fast compte pour le jour où il se termine.</Text>
      <Row>
        {WEEKDAYS.map((w) => (
          <Chip
            key={w.day}
            label={w.short}
            selected={days.includes(w.day)}
            onPress={() => toggleDay(w.day)}
            role="checkbox"
            round
            accessibilityLabel={w.name}
          />
        ))}
      </Row>

      {errors.map((e) => (
        <Text key={e} variant="error">
          {e}
        </Text>
      ))}
      <Text variant="small">
        Le Fast en cours n'est pas modifié : un nouveau Plan s'applique à partir du prochain Fast.
      </Text>
      <Button
        label={saving ? 'Enregistrement…' : 'Enregistrer'}
        onPress={save}
        disabled={saving || errors.length > 0}
        style={{ marginTop: space[4] }}
      />
    </Screen>
  );
}
