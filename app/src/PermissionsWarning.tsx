import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePermissions } from './notifications';

/** Visible warning while notifications or exact alarms are refused, with a button to fix it. */
export function PermissionsWarning() {
  const { permissions, request } = usePermissions();
  if (!permissions || (permissions.notifications && permissions.exactAlarms)) return null;

  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>
        {!permissions.notifications
          ? 'Les notifications sont désactivées : tu ne seras pas prévenu du début ni de la fin de tes Fasts.'
          : 'Les alarmes exactes sont refusées : tes notifications peuvent arriver en retard.'}
      </Text>
      <Pressable onPress={request} style={styles.button} accessibilityRole="button">
        <Text style={styles.buttonText}>Autoriser</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#fdecea', borderRadius: 12, padding: 16, gap: 12, alignSelf: 'stretch' },
  text: { color: '#8a1c12', fontSize: 15 },
  button: { alignSelf: 'flex-start', backgroundColor: '#8a1c12', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: '600' },
});
