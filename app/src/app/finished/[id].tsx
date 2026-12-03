import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text as RNText, View } from 'react-native';
import { celebration, finished, streaks, type EndedFast } from '../../engine/fasts';
import { stageAt } from '../../engine/stages';
import { hm, t } from '../../i18n';
import { loadFasts } from '../../storage/fasts';
import { loadGoalHours } from '../../storage/settings';
import { Button, Card, DateTime, Loading, radius, Screen, space, Text, type, useColors } from '../../ui';
import { useStored } from '../../useStored';

const BADGE = 96;

/**
 * Congratulation A (design.md, D9): the badge pops in, the tick fades in, two rings widen and fade, then the
 * rest of the screen rises. Played once, on mount; skipped when the phone asks to reduce motion.
 */
function Celebration({ play, children }: { play: boolean; children: ReactNode }) {
  const c = useColors();
  const [badge, tick, ring1, ring2, rest] = useRef([0, 0, 0, 0, 0].map(() => new Animated.Value(play ? 0 : 1))).current;
  const [ready, setReady] = useState(!play);
  useEffect(() => {
    if (!play) return;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      setReady(true);
      if (celebration(play, reduce) === 'still') return [badge, tick, ring1, ring2, rest].forEach((v) => v.setValue(1));
      const to = (v: Animated.Value, duration: number, delay = 0) => Animated.timing(v, { toValue: 1, duration, delay, useNativeDriver: true });
      Animated.sequence([
        Animated.spring(badge, { toValue: 1, friction: 5, useNativeDriver: true }),
        Animated.parallel([to(tick, 250), to(ring1, 700), to(ring2, 700, 150)]),
        to(rest, 300),
      ]).start();
    });
  }, [play, badge, tick, ring1, ring2, rest]);
  if (!play) return <View style={styles.rest}>{children}</View>;
  if (!ready) return null;

  const ring = (v: Animated.Value) => (
    <Animated.View
      style={[
        styles.ring,
        { borderColor: c.accent, opacity: v.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.6, 0] }) },
        { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }] },
      ]}
    />
  );
  return (
    <>
      <View style={styles.badgeBox} importantForAccessibility="no-hide-descendants">
        {ring(ring1)}
        {ring(ring2)}
        <Animated.View style={[styles.badge, { backgroundColor: c.accent, transform: [{ scale: badge }] }]}>
          <Animated.View style={{ opacity: tick, transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
            <RNText style={[styles.tick, { color: c.onAccent }]}>✓</RNText>
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.rest, { opacity: rest, transform: [{ translateY: rest.interpolate({ inputRange: [0, 1], outputRange: [space[6], 0] }) }] }]}>
        {children}
      </Animated.View>
    </>
  );
}

/** "Fast complete", right after a stop: length, hours, Stage reached, goal of the day and Streak. */
export default function FinishedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [fasts] = useStored(loadFasts);
  const [goal] = useStored(loadGoalHours);
  if (!fasts || goal === undefined) return <Loading />;
  const fast = fasts.find((f): f is EndedFast => f.id === id && !!f.end);
  if (!fast) return <Screen><Text>{t('finished.gone')}</Text></Screen>;

  const length = fast.end.getTime() - fast.start.getTime();
  const day = finished(fasts, fast, goal);
  const stage = stageAt(length);
  const now = new Date();

  return (
    <Screen scroll>
      <Celebration play={day.celebrate}>
        <Text variant="title" style={styles.center} accessibilityRole="header">
          {day.celebrate ? t('finished.bravo') : t('finished.title')}
        </Text>
        <Text variant="strong" style={styles.center}>
          {day.reached ? t('finished.goalReached', { hours: goal }) : t('finished.goalMissing', { duration: hm(day.missingMs) })}
        </Text>
        <Card>
          <Text variant="label">{t('finished.duration')}</Text>
          <Text variant="title">{hm(length)}</Text>
          <DateTime date={fast.start} end={fast.end} now={now} />
          {stage && <Text variant="small">{t('stage.reachedName', { name: t(`stage.${stage.key}`) })}</Text>}
        </Card>
        <Text variant="muted">{t('home.streak', { count: streaks(fasts, goal, now).current })}</Text>
        <Text variant="muted">{t('finished.today', { duration: hm(day.dayMs) })}</Text>
        <Button label={t('finished.done')} onPress={() => router.dismissTo('/')} />
      </Celebration>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  badgeBox: { alignSelf: 'center', width: BADGE * 2, height: BADGE * 2, alignItems: 'center', justifyContent: 'center' },
  badge: { width: BADGE, height: BADGE, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: BADGE, height: BADGE, borderRadius: radius.pill, borderWidth: 2 },
  tick: type.counter,
  rest: { gap: space[3] },
});
