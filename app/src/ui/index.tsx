import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Link as RouterLink, router, type Href, type LinkProps } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock, counterParts, parseClock } from '../format';
import { relativeDay, t } from '../i18n';
import { radius, space, touchMin, type, useColors } from './theme';

export { radius, space, statusColors, touchMin, type, useColors } from './theme';

/** The container of every screen: themed background, 24 margin. `scroll` for forms and lists, `centered` for Home. */
export function Screen({ children, scroll, centered }: { children: ReactNode; scroll?: boolean; centered?: boolean }) {
  const c = useColors();
  const style = [styles.screen, centered && styles.centered, { backgroundColor: c.background }];
  return scroll ? <ScrollView contentContainerStyle={style} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={[style, styles.fill]}>{children}</View>;
}

/** Shown while a screen loads its data. */
export function Loading() {
  const c = useColors();
  return <ActivityIndicator color={c.accent} style={[styles.fill, { backgroundColor: c.background }]} />;
}

type Variant = 'body' | 'muted' | 'small' | 'heading' | 'title' | 'label' | 'error' | 'strong';

/** Text typed by the theme. `muted` and `small` are secondary text, `error` is in the danger colour. */
export function Text({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  const c = useColors();
  const look = {
    body: [type.body, { color: c.text }],
    strong: [type.bodyStrong, { color: c.text }],
    muted: [type.body, { color: c.textMuted }],
    small: [type.small, { color: c.textMuted }],
    heading: [type.heading, { color: c.text, marginTop: space[3] }],
    title: [type.title, { color: c.text }],
    label: [type.label, { color: c.textMuted }],
    error: [type.small, { color: c.danger }],
  }[variant];
  return <RNText {...props} style={[look, style]} />;
}

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  small?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** One `primary` button per screen at most; `secondary` has an outline; `danger` is for deleting. */
export function Button({ label, variant = 'primary', small, disabled, style, ...props }: ButtonProps) {
  const c = useColors();
  const look = {
    primary: { box: { backgroundColor: c.accent }, text: [type.bodyStrong, { color: c.onAccent }] },
    secondary: { box: { borderColor: c.text, borderWidth: 1 }, text: [type.body, { color: c.text }] },
    danger: { box: {}, text: [type.body, { color: c.danger }] },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      {...props}
      disabled={disabled}
      style={[styles.button, small && styles.buttonSmall, look.box, disabled && styles.off, style]}
    >
      <RNText style={look.text}>{label}</RNText>
    </Pressable>
  );
}

/** A pill to pick one option (`radio`) or several (`checkbox`); `round` for one letter, such as a weekday. */
export function Chip({
  label,
  selected,
  onPress,
  role,
  round,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox';
  round?: boolean;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        round && styles.chipRound,
        selected ? { backgroundColor: c.accent, borderColor: c.accent } : { borderColor: c.borderStrong },
      ]}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
    >
      <RNText style={[type.body, { color: selected ? c.onAccent : c.text }]}>{label}</RNText>
    </Pressable>
  );
}

/** Chips or buttons side by side, wrapping. */
export const Row = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;

/** Sets one object apart, such as the status of a Fast. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

/** A navigation link, underlined in the accent colour. An action that saves something is a Button. */
export function Link({ style, ...props }: LinkProps) {
  const c = useColors();
  return <RouterLink {...props} style={[type.body, styles.link, { color: c.accent }, style]} />;
}

/** Three bars, or a cross: the app has no icon library. */
function MenuIcon({ cross }: { cross?: boolean }) {
  const c = useColors();
  const bar = [styles.bar, { backgroundColor: c.text }];
  return cross ? (
    <View style={styles.cross}>
      <View style={[bar, styles.crossBar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, styles.crossBar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  ) : (
    <View style={styles.bars}>
      <View style={bar} />
      <View style={bar} />
      <View style={bar} />
    </View>
  );
}

/** Home's menu button, for the header: opens a panel on the left with one row per screen. */
export function Menu({ title, items }: { title: string; items: { href: Href; label: string }[] }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.iconButton, styles.menuButton]} accessibilityRole="button" accessibilityLabel={t('menu.open')}>
        <MenuIcon />
      </Pressable>
      {/* A plain Modal: a drawer with a swipe gesture would need native modules. Back closes it. */}
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <View style={styles.menuLayout}>
          <View
            style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border, paddingTop: insets.top, paddingBottom: insets.bottom }]}
            accessibilityViewIsModal
          >
            <View style={styles.panelHeader}>
              <Pressable onPress={close} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t('menu.close')}>
                <MenuIcon cross />
              </Pressable>
              <RNText style={[type.title, { color: c.text }]}>{title}</RNText>
            </View>
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            {items.map(({ href, label }) => (
              <Pressable
                key={label}
                onPress={() => {
                  close();
                  router.push(href);
                }}
                style={styles.menuItem}
                accessibilityRole="link"
              >
                <RNText style={[type.body, { color: c.text }]}>{label}</RNText>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={close} style={[styles.fill, { backgroundColor: c.scrim }]} accessibilityRole="button" accessibilityLabel={t('menu.close')} />
        </View>
      </Modal>
    </>
  );
}

/** A text input. Hours are picked with a TimeField instead. */
export function Field({ style, ...props }: TextInputProps) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      {...props}
      style={[styles.field, { color: c.text, backgroundColor: c.surface, borderColor: c.borderStrong }, style]}
    />
  );
}

/** A warning that asks for one action. */
export function Notice({ message, action, onAction }: { message: string; action: string; onAction: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: c.dangerSoft }]} accessibilityRole="alert">
      <RNText style={[type.body, { color: c.danger }]}>{message}</RNText>
      <Pressable
        onPress={onAction}
        style={[styles.button, styles.buttonSmall, { backgroundColor: c.danger }]}
        accessibilityRole="button"
      >
        <RNText style={[type.bodyStrong, { color: c.onDanger }]}>{action}</RNText>
      </Pressable>
    </View>
  );
}

/** Home's big counter: a coloured label for the state, then hours and minutes, with the seconds small. */
export function Counter({ label, tone, ms, accessibilityLabel }: { label: string; tone: 'fast' | 'eating'; ms: number; accessibilityLabel: string }) {
  const c = useColors();
  const { big, unit, rest, seconds } = counterParts(ms);
  return (
    <>
      <RNText style={[type.label, { color: tone === 'fast' ? c.accent : c.eating }]}>{label}</RNText>
      <RNText style={[type.counter, { color: c.text }]} accessibilityLabel={accessibilityLabel}>
        {big}
        <RNText style={styles.unit}> {unit} </RNText>
        {rest}
        <RNText style={[styles.unit, { color: c.textMuted }]}> {seconds}</RNText>
      </RNText>
    </>
  );
}

/** "today 19:00": the day muted, the time bold with tabular digits. A range does not repeat the same day. */
export function DateTime({ date, end, now }: { date: Date; end?: Date; now: Date }) {
  const c = useColors();
  const part = (d: Date, day: string | undefined) => (
    <>
      {day !== undefined && <RNText style={{ color: c.textMuted }}>{day} </RNText>}
      <RNText style={styles.time}>{clock(d)}</RNText>
    </>
  );
  const [startDay, endDay] = [relativeDay(date, now), end && relativeDay(end, now)];
  return (
    <RNText style={[type.body, { color: c.text }]}>
      {part(date, startDay)}
      {end && (
        <>
          <RNText style={{ color: c.textMuted }}> → </RNText>
          {part(end, endDay === startDay ? undefined : endDay)}
        </>
      )}
    </RNText>
  );
}

/** How far `now` is between `start` and `end`, with both hours under the bar. */
export function ProgressBar({ start, end, now, tone }: { start: Date; end: Date; now: Date; tone: 'fast' | 'eating' }) {
  const c = useColors();
  const span = end.getTime() - start.getTime();
  const percent = Math.round(Math.min(1, Math.max(0, span > 0 ? (now.getTime() - start.getTime()) / span : 1)) * 100);
  return (
    <View style={styles.progress}>
      <View
        style={[styles.track, { backgroundColor: c.border }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View style={[styles.fillBar, { width: `${percent}%`, backgroundColor: tone === 'fast' ? c.accent : c.eating }]} />
      </View>
      <View style={styles.ends}>
        <DateTime date={start} now={now} />
        <DateTime date={end} now={now} />
      </View>
    </View>
  );
}

/** A time of day ("19:00"), picked with Android's own time picker in 24 h. */
export function TimeField({ value, onChange, accessibilityLabel }: { value: string; onChange: (clock: string) => void; accessibilityLabel: string }) {
  const c = useColors();
  const open = () => {
    const at = parseClock(value) ?? { hour: 12, minute: 0 };
    DateTimePickerAndroid.open({
      value: new Date(2000, 0, 1, at.hour, at.minute),
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => event.type === 'set' && date && onChange(clock(date)),
    });
  };
  return (
    <Pressable
      onPress={open}
      style={[styles.timeField, { backgroundColor: c.surface, borderColor: c.borderStrong }]}
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}, ${value}`}
    >
      <RNText style={[styles.timeText, { color: c.text }]}>{value}</RNText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flexGrow: 1, padding: space[6], gap: space[3] },
  centered: { alignItems: 'center', justifyContent: 'center', gap: space[2] },
  button: {
    minHeight: touchMin,
    paddingVertical: 13,
    paddingHorizontal: space[6],
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: { minHeight: 40, paddingVertical: space[2], paddingHorizontal: 14, borderRadius: radius.sm, alignSelf: 'flex-start' },
  off: { opacity: 0.4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { minHeight: 40, borderWidth: 1, borderRadius: radius.pill, paddingVertical: space[2], paddingHorizontal: 14, justifyContent: 'center' },
  chipRound: { width: 40, height: 40, paddingHorizontal: 0, alignItems: 'center' },
  card: { alignSelf: 'stretch', borderWidth: 1, borderRadius: radius.md, padding: space[4], gap: 10 },
  link: { textDecorationLine: 'underline', paddingVertical: space[1] },
  iconButton: { width: touchMin, height: touchMin, alignItems: 'center', justifyContent: 'center' },
  // Brings the bars in line with the screen margin: the header already insets its left side.
  menuButton: { marginLeft: -space[3] },
  bars: { gap: space[1] },
  bar: { width: 20, height: 2, borderRadius: 1 },
  cross: { width: 20, height: 20, justifyContent: 'center' },
  crossBar: { position: 'absolute' },
  menuLayout: { flex: 1, flexDirection: 'row' },
  panel: { width: '76%', maxWidth: 320, borderRightWidth: 1 },
  panelHeader: { height: 56, flexDirection: 'row', alignItems: 'center', gap: space[1], paddingHorizontal: space[1] },
  divider: { height: 1, marginBottom: space[2] },
  menuItem: { minHeight: touchMin, paddingHorizontal: space[6], justifyContent: 'center' },
  field: { borderWidth: 1, borderRadius: radius.sm, padding: space[3], fontSize: 18 },
  notice: { alignSelf: 'stretch', borderRadius: radius.md, padding: space[4], gap: space[3] },
  unit: { fontSize: 24, fontWeight: '400' },
  time: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  progress: { alignSelf: 'stretch', gap: space[2], marginTop: space[4] },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fillBar: { height: '100%', borderRadius: radius.pill },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  timeField: {
    alignSelf: 'flex-start',
    minHeight: touchMin,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingVertical: space[2],
    paddingHorizontal: space[4],
    justifyContent: 'center',
  },
  timeText: { fontSize: 24, lineHeight: 32, fontVariant: ['tabular-nums'] },
});
