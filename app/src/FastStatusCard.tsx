import { useState } from 'react';
import { Alert } from 'react-native';
import { brokenAtFromClock, declaredFor, statusOf, type DeclaredStatus, type Fast, type FastStatus } from './engine/schedule';
import { EditFastLink } from './EditFastLink';
import { clock, parseClock } from './format';
import { t } from './i18n';
import { rescheduleNotifications } from './notifications';
import { clearStatus, declareStatus } from './storage/statuses';
import { Button, Card, DateTime, Row, space, Text, TimeField } from './ui';

type Props = { fast: Fast; declared: DeclaredStatus[]; now: Date; onChange: () => void; linkToDetail?: boolean };

export const statusLabel = (status: FastStatus) => t(`status.${status}`);

/** Status of a Fast, with the actions to declare it Broken or Skipped, or to withdraw that. */
export function FastStatusCard({ fast, declared, now, onChange, linkToDetail = true }: Props) {
  const [breaking, setBreaking] = useState<string>();
  const status = statusOf(fast, declared, now);
  const mine = declaredFor(fast, declared);
  const parsed = breaking === undefined ? undefined : parseClock(breaking);
  const at = parsed && brokenAtFromClock(fast, parsed, now);

  const run = async (change: () => Promise<void>) => {
    try {
      await change();
      setBreaking(undefined);
      rescheduleNotifications();
      onChange();
    } catch (e) {
      Alert.alert(t('fast.statusNotSaved'), String(e));
    }
  };

  return (
    <Card style={{ marginTop: space[6] }}>
      <Text variant="strong">
        {t('fast.title')} <DateTime date={fast.start} now={now} /> : {statusLabel(status)}
        {mine?.status === 'broken' && ` ${t('fast.statusAt', { time: clock(mine.brokenAt) })}`}
      </Text>

      {linkToDetail && fast.end <= now && <EditFastLink fast={fast} label={t('fast.details')} />}

      {(status === 'broken' || status === 'skipped') && (
        <Button small variant="secondary" label={t('fast.clearStatus')} onPress={() => run(() => clearStatus(fast.plannedStart))} />
      )}

      {(status === 'inProgress' || status === 'completed') && breaking === undefined && (
        <Row>
          <Button small variant="secondary" label={t('fast.iBrokeIt')} onPress={() => setBreaking(clock(now < fast.end ? now : fast.end))} />
          <Button small variant="secondary" label={t('fast.iSkippedIt')} onPress={() => run(() => declareStatus({ fastStart: fast.plannedStart, status: 'skipped' }))} />
        </Row>
      )}

      {breaking !== undefined && (
        <>
          <Text variant="small">{t('fast.brokenTime')}</Text>
          <TimeField value={breaking} onChange={setBreaking} accessibilityLabel={t('fast.brokenTimeA11y')} />
          {!at && (
            <Text variant="error">{t('fast.brokenTimeError', { start: clock(fast.start), end: clock(fast.end) })}</Text>
          )}
          <Row>
            <Button
              small
              variant="secondary"
              label={t('common.confirm')}
              disabled={!at}
              onPress={() => at && run(() => declareStatus({ fastStart: fast.plannedStart, status: 'broken', brokenAt: at }))}
            />
            <Button small variant="secondary" label={t('common.back')} onPress={() => setBreaking(undefined)} />
          </Row>
        </>
      )}
    </Card>
  );
}
