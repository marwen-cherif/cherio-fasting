import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { fastError, forgottenHours, type ManualFast } from '../../engine/fasts';
import { errorText, hm, t } from '../../i18n';
import { deleteFast, loadFasts, newFast, saveFast } from '../../storage/fasts';
import { Button, DateTimeField, Loading, Screen, Text } from '../../ui';
import { useStored } from '../../useStored';

/** "Edit fast": start and end of a fast, or the start of the one in progress. Also adds a forgotten fast. */
export default function FastScreen() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const [fasts] = useStored(loadFasts);
  const [fast, setFast] = useState<ManualFast>();
  const [saving, setSaving] = useState(false);
  const isNew = id === 'new';
  useEffect(() => {
    if (!fasts || fast) return;
    const hours = forgottenHours(day, new Date());
    setFast(isNew ? newFast(hours.start, hours.end) : fasts.find((f) => f.id === id));
  }, [fasts, fast, isNew, day, id]);
  if (!fasts) return <Loading />;
  if (!fast) return <Screen><Text>{t('fast.gone')}</Text></Screen>;

  const now = new Date();
  const error = fastError(fasts, fast, now);

  const save = async () => {
    if (error) return;
    setSaving(true);
    try {
      await saveFast(fast);
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert(t('common.fastNotSaved'), String(e));
    }
  };

  const remove = () =>
    Alert.alert(t('fast.deleteConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteFast(fast.id);
            router.back();
          } catch (e) {
            Alert.alert(t('fast.notDeleted'), String(e));
          }
        },
      },
    ]);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: isNew ? t('screens.addFast') : t('screens.editFast') }} />
      <Text variant="label">{t('fast.start')}</Text>
      <DateTimeField value={fast.start} onChange={(start) => setFast({ ...fast, start })} max={now} accessibilityLabel={t('fast.startA11y')} />
      <Text variant="label">{t('fast.end')}</Text>
      {fast.end ? (
        <DateTimeField value={fast.end} onChange={(end) => setFast({ ...fast, end })} max={now} accessibilityLabel={t('fast.endA11y')} />
      ) : (
        <Text>{t('fast.inProgress')}</Text>
      )}
      <Text variant="strong">{t('fast.duration', { duration: hm((fast.end ?? now).getTime() - fast.start.getTime()) })}</Text>
      {error && <Text variant="error">{errorText(error)}</Text>}
      <Button label={saving ? t('common.saving') : t('common.save')} onPress={save} disabled={!!error || saving} />
      {!isNew && <Button label={t('fast.delete')} variant="danger" onPress={remove} />}
    </Screen>
  );
}
