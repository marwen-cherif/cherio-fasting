import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';
import type { Fast } from './engine/schedule';

/** The detail screen of one Fast. */
export const fastHref = (fast: Fast) =>
  ({ pathname: '/fast/[plannedStart]', params: { plannedStart: String(fast.plannedStart.getTime()) } }) as const;

/** Opens the detail of one Fast, where its status and hours can be changed. */
export function EditFastLink({ fast, label }: { fast: Fast; label: string }) {
  return (
    <Link href={fastHref(fast)} style={styles.link}>
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 15, color: '#222', textDecorationLine: 'underline' },
});
