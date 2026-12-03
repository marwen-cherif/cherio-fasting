import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { fastError, type ManualFast } from './engine/fasts';
import { errorText, hm, t } from './i18n';
import { saveFast } from './storage/fasts';
import { Button, DateTimeField, radius, space, Text, useColors } from './ui';
import { useNow } from './useNow';

/** "Stop the fast?": the length so far and an end time, now unless changed. Confirming opens "Fast complete". */
export function StopSheet({ fast, fasts, onClose }: { fast: ManualFast; fasts: ManualFast[]; onClose: () => void }) {
  const c = useColors();
  // Follows the clock until the user picks a time.
  const [picked, setPicked] = useState<Date>();
  const now = useNow();
  const end = picked ?? now;
  const error = fastError(fasts, { ...fast, end }, new Date());

  const stop = async () => {
    if (error) return;
    try {
      await saveFast({ ...fast, end });
      onClose();
      router.push({ pathname: '/finished/[id]', params: { id: fast.id } });
    } catch (e) {
      Alert.alert(t('common.fastNotSaved'), String(e));
    }
  };

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.layout}>
        <Pressable onPress={onClose} style={[styles.fill, { backgroundColor: c.scrim }]} accessibilityRole="button" accessibilityLabel={t('stop.keepGoing')} />
        <View style={[styles.sheet, { backgroundColor: c.surface, borderColor: c.border }]} accessibilityViewIsModal>
          <Text variant="title">{t('stop.title')}</Text>
          <Text>{t('stop.youFasted', { duration: hm(end.getTime() - fast.start.getTime()) })}</Text>
          <Text variant="label">{t('stop.endTime')}</Text>
          <DateTimeField value={end} onChange={setPicked} max={new Date()} accessibilityLabel={t('stop.endA11y')} />
          {error ? <Text variant="error">{errorText(error)}</Text> : <Text variant="small">{t('stop.countsForEndDay')}</Text>}
          <Button label={t('stop.confirm')} onPress={stop} disabled={!!error} />
          <Button label={t('stop.keepGoing')} variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1 },
  fill: { flex: 1 },
  sheet: { borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, padding: space[6], gap: space[3], paddingBottom: space[8] },
});
