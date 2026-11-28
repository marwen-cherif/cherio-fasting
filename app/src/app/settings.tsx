import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { AccountSection } from '../AccountSection';
import { EATING_WINDOW_ENDING_MINUTES, type NotificationKind, type NotificationSettings } from '../engine/notifications';
import { rescheduleNotifications } from '../notifications';
import { PermissionsWarning } from '../PermissionsWarning';
import { PrayerTimesSection } from '../PrayerTimesSection';
import { RamadanSection } from '../RamadanSection';
import { exportBackup, importBackup } from '../storage/backup';
import { loadNotificationSettings, saveNotificationSetting, saveSuhoorMinutes, SUHOOR_MINUTES_CHOICES } from '../storage/settings';
import { Button, Chip, Loading, Row, Screen, space, Text, useColors } from '../ui';

const KINDS: { kind: NotificationKind; label: string }[] = [
  { kind: 'fastStart', label: 'Début du Fast' },
  { kind: 'fastEnd', label: 'Fin du Fast' },
  { kind: 'eatingWindowEnding', label: `Fin de l'Eating window (${EATING_WINDOW_ENDING_MINUTES} min avant)` },
  { kind: 'suhoor', label: "Ramadan : fin du Suhoor (avant l'Imsak)" },
  { kind: 'iftar', label: "Ramadan : l'Iftar" },
];

export default function SettingsScreen() {
  const [settings, setSettings] = useState<NotificationSettings>();
  const [imports, setImports] = useState(0);
  useEffect(() => {
    loadNotificationSettings().then(setSettings);
  }, []);
  const c = useColors();
  if (!settings) return <Loading />;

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

  const setSuhoorMinutes = async (minutes: number) => {
    const before = settings.suhoorMinutes;
    setSettings((s) => s && { ...s, suhoorMinutes: minutes });
    try {
      await saveSuhoorMinutes(minutes);
      rescheduleNotifications();
    } catch (e) {
      setSettings((s) => s && { ...s, suhoorMinutes: before });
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
      setImports((n) => n + 1);
      Alert.alert('Import terminé', `${result.written} enregistrement(s) ajouté(s) ou mis à jour.`);
    } catch (e) {
      Alert.alert("L'import a échoué, rien n'a été modifié", String(e));
    }
  };

  return (
    <Screen scroll>
      <PermissionsWarning />
      <Text variant="heading">Notifications</Text>
      {KINDS.map(({ kind, label }) => (
        <View key={kind} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Switch
            value={settings[kind]}
            onValueChange={(v) => toggle(kind, v)}
            trackColor={{ true: c.accent, false: c.borderStrong }}
            thumbColor={c.surface}
            accessibilityLabel={label}
          />
        </View>
      ))}
      {settings.suhoor && (
        <>
          <Text>Rappel de Suhoor, avant l'Imsak :</Text>
          <Row>
            {SUHOOR_MINUTES_CHOICES.map((m) => (
              <Chip key={m} label={`${m} min`} selected={settings.suhoorMinutes === m} onPress={() => setSuhoorMinutes(m)} role="radio" />
            ))}
          </Row>
        </>
      )}

      <Text variant="heading">Ramadan</Text>
      <RamadanSection key={imports} />

      <PrayerTimesSection key={imports} />

      <Text variant="heading">Sauvegarde</Text>
      <Text variant="small">
        Un fichier JSON avec toutes tes données, à ranger où tu veux. L'import fusionne : la version la plus récente de chaque
        enregistrement gagne.
      </Text>
      <Button variant="secondary" label="Exporter mes données" onPress={backup} />
      <Button variant="secondary" label="Importer une sauvegarde" onPress={restore} />

      <AccountSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  label: { flex: 1 },
});
