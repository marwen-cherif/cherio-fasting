import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { AccountSection } from '../AccountSection';
import type { NotificationKind, NotificationSettings } from '../engine/notifications';
import { errorText, t } from '../i18n';
import { rescheduleNotifications } from '../notifications';
import { PermissionsWarning } from '../PermissionsWarning';
import { PrayerTimesSection } from '../PrayerTimesSection';
import { RamadanSection } from '../RamadanSection';
import { exportBackup, importBackup } from '../storage/backup';
import {
  GOAL_CHOICES,
  loadGoalHours,
  loadNotificationSettings,
  saveGoalHours,
  saveNotificationSetting,
  saveSuhoorMinutes,
  SUHOOR_MINUTES_CHOICES,
} from '../storage/settings';
import { Button, Chip, Loading, Row, Screen, space, Text, useColors } from '../ui';

const kinds = (): { kind: NotificationKind; label: string }[] => [
  { kind: 'suhoor', label: t('settings.suhoor') },
  { kind: 'iftar', label: t('settings.iftar') },
];

export default function SettingsScreen() {
  const [settings, setSettings] = useState<NotificationSettings>();
  const [goal, setGoal] = useState<number>();
  const [imports, setImports] = useState(0);
  useEffect(() => {
    loadNotificationSettings().then(setSettings);
    loadGoalHours().then(setGoal);
  }, []);
  const c = useColors();
  if (!settings || goal === undefined) return <Loading />;

  const chooseGoal = async (hours: number) => {
    const before = goal;
    setGoal(hours);
    try {
      await saveGoalHours(hours);
    } catch (e) {
      setGoal(before);
      Alert.alert(t('common.settingNotSaved'), String(e));
    }
  };

  const toggle = async (kind: NotificationKind, enabled: boolean) => {
    setSettings((s) => s && { ...s, [kind]: enabled });
    try {
      await saveNotificationSetting(kind, enabled);
      rescheduleNotifications();
    } catch (e) {
      setSettings((s) => s && { ...s, [kind]: !enabled });
      Alert.alert(t('common.settingNotSaved'), String(e));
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
      Alert.alert(t('common.settingNotSaved'), String(e));
    }
  };

  const backup = async () => {
    try {
      await exportBackup();
    } catch (e) {
      Alert.alert(t('settings.exportFailed'), String(e));
    }
  };

  const restore = async () => {
    try {
      const result = await importBackup();
      if ('canceled' in result) return;
      if ('error' in result) return Alert.alert(t('settings.importRefused'), errorText(result.error));
      rescheduleNotifications();
      setSettings(await loadNotificationSettings());
      setGoal(await loadGoalHours());
      setImports((n) => n + 1);
      Alert.alert(t('settings.importDone'), t('settings.imported', { count: result.written }));
    } catch (e) {
      Alert.alert(t('settings.importFailed'), String(e));
    }
  };

  return (
    <Screen scroll>
      <PermissionsWarning />
      <Text variant="heading">{t('settings.goal')}</Text>
      <Text variant="small">{t('settings.goalHelp')}</Text>
      <Row>
        {GOAL_CHOICES.map((h) => (
          <Chip
            key={h}
            label={t('common.hours', { n: h })}
            selected={goal === h}
            onPress={() => chooseGoal(h)}
            role="radio"
            accessibilityLabel={t('settings.goalA11y', { hours: h })}
          />
        ))}
      </Row>

      <Text variant="heading">{t('settings.notifications')}</Text>
      {kinds().map(({ kind, label }) => (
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
          <Text>{t('settings.suhoorMinutes')}</Text>
          <Row>
            {SUHOOR_MINUTES_CHOICES.map((m) => (
              <Chip key={m} label={t('common.minutes', { n: m })} selected={settings.suhoorMinutes === m} onPress={() => setSuhoorMinutes(m)} role="radio" />
            ))}
          </Row>
        </>
      )}

      <Text variant="heading">{t('settings.ramadan')}</Text>
      <RamadanSection key={imports} />

      <PrayerTimesSection key={imports} />

      <Text variant="heading">{t('settings.backup')}</Text>
      <Text variant="small">{t('settings.backupHelp')}</Text>
      <Button variant="secondary" label={t('settings.export')} onPress={backup} />
      <Button variant="secondary" label={t('settings.import')} onPress={restore} />

      <AccountSection />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  label: { flex: 1 },
});
