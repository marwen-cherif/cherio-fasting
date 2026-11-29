import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { PROTOCOLS, type ProtocolId } from '../engine/protocols';
import { clock, parseClock } from '../format';
import { hours, locale, t } from '../i18n';
import { rescheduleNotifications } from '../notifications';
import { savePlan } from '../storage/plans';
import { Button, Chip, Field, Loading, Row, Screen, space, Text, TimeField } from '../ui';
import { usePlanVersions } from '../usePlanVersions';

// Monday first, in both languages. Values are JS weekdays (0 = Sunday); 1 January 2024 was a Monday.
const weekdays = () =>
  [1, 2, 3, 4, 5, 6, 0].map((day) => {
    const d = new Date(2024, 0, day === 0 ? 7 : day);
    return { day, short: d.toLocaleDateString(locale(), { weekday: 'narrow' }), name: d.toLocaleDateString(locale(), { weekday: 'long' }) };
  });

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
    !eatingWindowStart && t('common.timeFormat'),
    !(eatingWindowMinutes >= 30 && eatingWindowMinutes <= 23 * 60) && t('plan.lengthError', { min: hours(30), max: hours(23 * 60) }),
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
      Alert.alert(t('plan.notSaved'), String(e));
    }
  };

  return (
    <Screen scroll>
      <Text variant="heading">{t('plan.protocol')}</Text>
      <Row>
        {PROTOCOLS.map((p) => (
          <Chip key={p.id} label={p.id === 'custom' ? t('plan.custom') : p.label} selected={protocol === p.id} onPress={() => setProtocol(p.id)} role="radio" />
        ))}
      </Row>
      {protocol === 'custom' && (
        <>
          <Text variant="small">{t('plan.customHours')}</Text>
          <Field
            value={customHours}
            onChangeText={setCustomHours}
            keyboardType="decimal-pad"
            accessibilityLabel={t('plan.customHoursA11y')}
          />
        </>
      )}

      <Text variant="heading">{t('plan.start')}</Text>
      <TimeField value={start} onChange={setStart} accessibilityLabel={t('plan.startA11y')} />
      <Text variant="small">{t('plan.summary', { fast: hours(24 * 60 - eatingWindowMinutes), eating: hours(eatingWindowMinutes) })}</Text>

      <Text variant="heading">{t('plan.days')}</Text>
      <Text variant="small">{t('plan.countsForEndDay')}</Text>
      <Row>
        {weekdays().map((w) => (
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
      <Text variant="small">{t('plan.appliesFromNext')}</Text>
      <Button
        label={saving ? t('common.saving') : t('common.save')}
        onPress={save}
        disabled={saving || errors.length > 0}
        style={{ marginTop: space[4] }}
      />
    </Screen>
  );
}
