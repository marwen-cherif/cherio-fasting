import { useState } from 'react';
import { Alert } from 'react-native';
import { brokenAtFromClock, declaredFor, statusOf, type DeclaredStatus, type Fast } from './engine/schedule';
import { EditFastLink } from './EditFastLink';
import { clock, parseClock } from './format';
import { rescheduleNotifications } from './notifications';
import { clearStatus, declareStatus } from './storage/statuses';
import { Button, Card, DateTime, Row, space, Text, TimeField } from './ui';

type Props = { fast: Fast; declared: DeclaredStatus[]; now: Date; onChange: () => void; linkToDetail?: boolean };

export const STATUS_LABELS = { planned: 'Prévu', inProgress: 'En cours', completed: 'Completed', broken: 'Broken', skipped: 'Skipped' };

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
      Alert.alert("Le statut n'a pas pu être enregistré", String(e));
    }
  };

  return (
    <Card style={{ marginTop: space[6] }}>
      <Text variant="strong">
        Fast du <DateTime date={fast.start} now={now} /> : {STATUS_LABELS[status]}
        {mine?.status === 'broken' && ` à ${clock(mine.brokenAt)}`}
      </Text>

      {linkToDetail && fast.end <= now && <EditFastLink fast={fast} label="Détail et heures" />}

      {(status === 'broken' || status === 'skipped') && (
        <Button small variant="secondary" label="Retirer le statut" onPress={() => run(() => clearStatus(fast.plannedStart))} />
      )}

      {(status === 'inProgress' || status === 'completed') && breaking === undefined && (
        <Row>
          <Button small variant="secondary" label="Je l'ai rompu" onPress={() => setBreaking(clock(now < fast.end ? now : fast.end))} />
          <Button small variant="secondary" label="Skipped" onPress={() => run(() => declareStatus({ fastStart: fast.plannedStart, status: 'skipped' }))} />
        </Row>
      )}

      {breaking !== undefined && (
        <>
          <Text variant="small">Heure de rupture</Text>
          <TimeField value={breaking} onChange={setBreaking} accessibilityLabel="Heure de rupture du Fast" />
          {!at && (
            <Text variant="error">
              L'heure doit être entre {clock(fast.start)} et {clock(fast.end)}, et pas dans le futur.
            </Text>
          )}
          <Row>
            <Button
              small
              variant="secondary"
              label="Confirmer"
              disabled={!at}
              onPress={() => at && run(() => declareStatus({ fastStart: fast.plannedStart, status: 'broken', brokenAt: at }))}
            />
            <Button small variant="secondary" label="Retour" onPress={() => setBreaking(undefined)} />
          </Row>
        </>
      )}
    </Card>
  );
}
