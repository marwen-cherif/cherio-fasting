import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { EATING_WINDOW_ENDING_MINUTES, type NotificationKind, type NotificationSettings } from '../engine/notifications';
import { rescheduleNotifications } from '../notifications';
import { PermissionsWarning } from '../PermissionsWarning';
import { exportBackup, importBackup } from '../storage/backup';
import { loadNotificationSettings, saveNotificationSetting } from '../storage/settings';

const KINDS: { kind: NotificationKind; label: string }[] = [
  { kind: 'fastStart', label: 'Début du Fast' },
  { kind: 'fastEnd', label: 'Fin du Fast' },
  { kind: 'eatingWindowEnding', label: `Fin de l'Eating window (${EATING_WINDOW_ENDING_MINUTES} min avant)` },
];

export default function SettingsScreen() {
  const [settings, setSettings] = useState<NotificationSettings>();
  useEffect(() => {
    loadNotificationSettings().then(setSettings);
  }, []);
  if (!settings) return <ActivityIndicator style={styles.screen} />;

  const toggle = async (kind: NotificationKind, enabled: boolean) => {
    setSettings((s) => s && { ...s, [kind]: enabled });
    try {
      await saveNotificationSetting(kind, enabled);
      rescheduleNotifications();
    } catch (e) {
      setSettings((s) => s && { ...s, [kind]: !enabled });
      Alert.alert("Le réglage n'a pas pu être enregistré", String(e));
    }
  };

  const backup = async () => {
    try {
      await exportBackup();
    } catch (e) {
      Alert.alert("L'export a échoué", String(e));
    }
  };

  const restore = async () => {
    try {
      const result = await importBackup();
      if ('canceled' in result) return;
      if ('error' in result) return Alert.alert("Import refusé, rien n'a été modifié", result.error);
      rescheduleNotifications();
      setSettings(await loadNotificationSettings());
      Alert.alert('Import terminé', `${result.written} enregistrement(s) ajouté(s) ou mis à jour.`);
    } catch (e) {
      Alert.alert("L'import a échoué, rien n'a été modifié", String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <PermissionsWarning />
      <Text style={styles.heading}>Notifications</Text>
      {KINDS.map(({ kind, label }) => (
        <View key={kind} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Switch value={settings[kind]} onValueChange={(v) => toggle(kind, v)} accessibilityLabel={label} />
        </View>
      ))}

      <Text style={styles.heading}>Sauvegarde</Text>
      <Text style={styles.hint}>
        Un fichier JSON avec toutes tes données, à ranger où tu veux. L'import fusionne : la version la plus récente de chaque
        enregistrement gagne.
      </Text>
      <Pressable onPress={backup} style={styles.button} accessibilityRole="button">
        <Text style={styles.buttonText}>Exporter mes données</Text>
      </Pressable>
      <Pressable onPress={restore} style={styles.button} accessibilityRole="button">
        <Text style={styles.buttonText}>Importer une sauvegarde</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12, backgroundColor: '#fff', flexGrow: 1 },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 16, flex: 1 },
  hint: { fontSize: 14, color: '#555' },
  button: { borderWidth: 1, borderColor: '#222', borderRadius: 12, padding: 14, alignItems: 'center' },
  buttonText: { fontSize: 16, color: '#222' },
});
