export const pad = (n: number) => String(n).padStart(2, '0');

/** 23:05:09 */
export const duration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};

/** 90 → "1,5" (hours, French decimal comma) */
export const hours = (minutes: number) => String(Math.round((minutes / 60) * 100) / 100).replace('.', ',');

/** 19:00 */
export const clock = (d: { getHours(): number; getMinutes(): number } | { hour: number; minute: number }) =>
  'hour' in d ? `${pad(d.hour)}:${pad(d.minute)}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "19:00" or "7h30" -> { hour: 19, minute: 0 }; undefined if it is not a valid time of day. */
export function parseClock(text: string): { hour: number; minute: number } | undefined {
  const match = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})?\s*$/.exec(text);
  if (!match) return undefined;
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)];
  return hour < 24 && minute < 60 ? { hour, minute } : undefined;
}

/** lun. 9 mars, 19:00 */
export const dayAndClock = (d: Date) =>
  `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' })}, ${clock(d)}`;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "aujourd'hui", "demain", "hier", else "sam. 21 nov." (with the year when it is not the current one). */
export function relativeDay(d: Date, now: Date): string {
  // Rounded: a day across a DST change lasts 23 or 25 hours.
  const days = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);
  if (days === 0) return "aujourd'hui";
  if (days === 1) return 'demain';
  if (days === -1) return 'hier';
  const year = d.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year });
}

/** 15:42:07 → { big: "15", unit: "h", rest: "42", seconds: "07" }; under an hour: { big: "42", unit: "min", seconds }. */
export function counterParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const [h, m, seconds] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, pad(s % 60)];
  return h > 0 ? { big: String(h), unit: 'h', rest: pad(m), seconds } : { big: String(m), unit: 'min', rest: '', seconds };
}

/** lundi 8 février 2027 */
export const longDay = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
