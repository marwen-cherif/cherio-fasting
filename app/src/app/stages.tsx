import { StyleSheet, View } from 'react-native';
import { homeState } from '../engine/fasts';
import { nextStage, STAGES } from '../engine/stages';
import { hm, stageAfter, t } from '../i18n';
import { loadFasts } from '../storage/fasts';
import { Card, Loading, radius, Screen, space, Text, useColors } from '../ui';
import { useNow } from '../useNow';
import { useStored } from '../useStored';

/** The four Stages with their study, marked as reached during a fast in progress. */
export default function StagesScreen() {
  const [fasts] = useStored(loadFasts);
  const now = useNow();
  const c = useColors();
  if (!fasts) return <Loading />;

  const state = homeState(fasts, now);
  const elapsedMs = state.kind === 'fasting' ? now.getTime() - state.fast.start.getTime() : undefined;
  const next = elapsedMs !== undefined ? nextStage(elapsedMs) : undefined;

  return (
    <Screen scroll>
      <Text variant="small">{t('stage.disclaimer')}</Text>
      {STAGES.map((s) => {
        const reached = elapsedMs !== undefined && s.afterMs <= elapsedMs;
        return (
          <Card key={s.key} style={reached && { borderColor: c.accent }}>
            <View style={styles.top}>
              <Text variant="label" style={reached && { color: c.accent }}>
                {stageAfter(s)}
              </Text>
              {reached && (
                <Text variant="small" style={[styles.badge, { backgroundColor: c.accent, color: c.onAccent }]}>
                  {t('stage.reachedBadge')}
                </Text>
              )}
            </View>
            <Text variant="strong">{t(`stage.${s.key}`)}</Text>
            <Text>{t(`stage.${s.key}Text`)}</Text>
            {next?.stage.key === s.key && <Text variant="small">{t('stage.next', { name: t(`stage.${s.key}`), duration: hm(next.inMs) })}</Text>}
            <Text variant="small">{t('stage.source', { source: s.source })}</Text>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { borderRadius: radius.pill, paddingHorizontal: space[2], overflow: 'hidden' },
});
