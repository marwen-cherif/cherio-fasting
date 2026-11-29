import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { fastAt, nearestClock, overrideError } from '../../engine/schedule';
import { FastStatusCard } from '../../FastStatusCard';
import { clock, parseClock } from '../../format';
import { errorText, t } from '../../i18n';
import { rescheduleNotifications } from '../../notifications';
import { loadOverrides, saveOverride } from '../../storage/overrides';
import { loadRamadanContext } from '../../storage/ramadan';
import { loadDeclaredStatuses } from '../../storage/statuses';
import { usePlanVersions } from '../../usePlanVersions';
import { useNow } from '../../useNow';
import { Button, DateTime, Loading, Screen, space, Text, TimeField } from '../../ui';
import { useStored } from '../../useStored';

/** Detail of one Fast: planned and real hours, status. Changing its hours never changes the Plan. */
export default function FastScreen() {
  const plannedStart = new Date(Number(useLocalSearchParams<{ plannedStart: string }>().plannedStart));
  const versions = usePlanVersions();
  const [overrides] = useStored(loadOverrides);
  const [declared, reloadDeclared] = useStored(loadDeclaredStatuses);
  const [ramadanContext] = useStored(loadRamadanContext);
  const ramadan = ramadanContext ?? undefined;
  // Undefined until edited: the inputs then show the current hours of the Fast.
  const [startText, setStart] = useState<string>();
  const [endText, setEnd] = useState<string>();
  const [saving, setSaving] = useState(false);
  const now = useNow();

  const planned = versions && fastAt(versions, plannedStart, [], ramadan);
  const fast = versions && overrides && fastAt(versions, plannedStart, overrides, ramadan);

  if (!versions || !overrides || !declared || ramadanContext === undefined) return <Loading />;
  if (!planned || !fast)
    return (
      <Screen>
        <Text>{t('fast.gone')}</Text>
      </Screen>
    );
  const [start, end] = [startText ?? clock(fast.start), endText ?? clock(fast.end)];

  // Times of day land within 12 hours of the planned ones, so a Fast can move past midnight.
  const [startTime, endTime] = [parseClock(start), parseClock(end)];
  const changed = startTime &&
    endTime && { plannedStart, start: nearestClock(planned.start, startTime), end: nearestClock(planned.end, endTime) };
  const refused = changed && overrideError(versions, overrides, changed, declared, ramadan);
  const error = !changed ? t('common.timeFormat') : refused && errorText(refused);

  const save = async () => {
    if (!changed || error) return;
    setSaving(true);
    try {
      await saveOverride(changed);
      rescheduleNotifications();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert(t('common.fastNotSaved'), String(e));
    }
  };

  return (
    <Screen scroll>
      <FastStatusCard fast={fast} declared={declared} now={now} onChange={reloadDeclared} linkToDetail={false} />

      <Text variant="heading">{t('fast.planned')}</Text>
      <Text variant="small">
        <DateTime date={planned.start} end={planned.end} now={now} />
        {t('fast.fromPlan')}
      </Text>

      <Text variant="heading">{t('fast.actualStart')}</Text>
      <TimeField value={start} onChange={setStart} accessibilityLabel={t('fast.startA11y')} />
      {changed && <DateTime date={changed.start} now={now} />}

      <Text variant="heading">{t('fast.actualEnd')}</Text>
      <TimeField value={end} onChange={setEnd} accessibilityLabel={t('fast.endA11y')} />
      {changed && <DateTime date={changed.end} now={now} />}

      {error && <Text variant="error">{error}</Text>}
      <Button
        label={saving ? t('common.saving') : t('common.save')}
        onPress={save}
        disabled={saving || !!error}
        style={{ marginTop: space[4] }}
      />
    </Screen>
  );
}
