import type { Fast } from './engine/schedule';
import { Link } from './ui';

/** The detail screen of one Fast. */
export const fastHref = (fast: Fast) =>
  ({ pathname: '/fast/[plannedStart]', params: { plannedStart: String(fast.plannedStart.getTime()) } }) as const;

/** Opens the detail of one Fast, where its status and hours can be changed. */
export function EditFastLink({ fast, label }: { fast: Fast; label: string }) {
  return <Link href={fastHref(fast)}>{label}</Link>;
}
