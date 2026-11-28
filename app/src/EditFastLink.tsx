import { Link } from 'expo-router';
import { StyleSheet } from 'react-native';
import type { Fast } from './engine/schedule';

/** Opens the screen that changes the hours of one Fast. */
export function EditFastLink({ fast, label }: { fast: Fast; label: string }) {
  return (
    <Link href={{ pathname: '/fast/[plannedStart]', params: { plannedStart: String(fast.plannedStart.getTime()) } }} style={styles.link}>
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 15, color: '#222', textDecorationLine: 'underline' },
});
