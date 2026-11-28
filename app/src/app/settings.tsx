import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { EATING_WINDOW_ENDING_MINUTES, type NotificationKind, type NotificationSettings } from '../engine/notifications';
import { rescheduleNotifications } from '../notifications';
import { PermissionsWarning } from '../PermissionsWarning';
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12, backgroundColor: '#fff', flexGrow: 1 },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 16, flex: 1 },
});
