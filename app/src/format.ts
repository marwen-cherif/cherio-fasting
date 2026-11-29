export const pad = (n: number) => String(n).padStart(2, '0');

/** 23:05:09 */
export const duration = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};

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

/** 15:42:07 → { big: "15", unit: "h", rest: "42", seconds: "07" }; under an hour: { big: "42", unit: "min", seconds }. */
export function counterParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const [h, m, seconds] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, pad(s % 60)];
  return h > 0 ? { big: String(h), unit: 'h', rest: pad(m), seconds } : { big: String(m), unit: 'min', rest: '', seconds };
}
