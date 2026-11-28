import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brokenAtFromClock, declaredFor, statusOf, type DeclaredStatus, type Fast } from './engine/schedule';
import { EditFastLink } from './EditFastLink';
import { clock, dayAndClock, parseClock } from './format';
import { rescheduleNotifications } from './notifications';
import { clearStatus, declareStatus } from './storage/statuses';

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
    <View style={styles.card}>
      <Text style={styles.title}>
        Fast du {dayAndClock(fast.start)} : {STATUS_LABELS[status]}
        {mine?.status === 'broken' && ` à ${clock(mine.brokenAt)}`}
      </Text>

      {linkToDetail && fast.end <= now && <EditFastLink fast={fast} label="Détail et heures" />}

      {(status === 'broken' || status === 'skipped') && (
        <Button label="Retirer le statut" onPress={() => run(() => clearStatus(fast.plannedStart))} />
      )}

      {(status === 'inProgress' || status === 'completed') && breaking === undefined && (
        <View style={styles.row}>
          <Button label="Je l'ai rompu" onPress={() => setBreaking(clock(now < fast.end ? now : fast.end))} />
          <Button label="Skipped" onPress={() => run(() => declareStatus({ fastStart: fast.plannedStart, status: 'skipped' }))} />
        </View>
      )}

      {breaking !== undefined && (
        <>
          <Text style={styles.label}>Heure de rupture</Text>
          <TextInput
            style={styles.input}
            value={breaking}
            onChangeText={setBreaking}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Heure de rupture du Fast"
          />
          {!at && (
            <Text style={styles.error}>
              L'heure doit être entre {clock(fast.start)} et {clock(fast.end)}, et pas dans le futur.
            </Text>
          )}
          <View style={styles.row}>
            <Button
              label="Confirmer"
              disabled={!at}
              onPress={() => at && run(() => declareStatus({ fastStart: fast.plannedStart, status: 'broken', brokenAt: at }))}
            />
            <Button label="Retour" onPress={() => setBreaking(undefined)} />
          </View>
        </>
      )}
    </View>
  );
}

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, disabled && styles.buttonOff]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', borderWidth: 1, borderColor: '#ddd', borderRadius: 12, padding: 16, gap: 10, marginTop: 24 },
  title: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, color: '#555' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 10, fontSize: 18 },
  error: { color: '#b00020', fontSize: 14 },
  button: { borderWidth: 1, borderColor: '#222', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  buttonOff: { opacity: 0.4 },
  buttonText: { fontSize: 15, color: '#222' },
});
