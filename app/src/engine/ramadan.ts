// Ramadan periods: proposed from the Umm al-Qura calendar, then confirmed by the user. Pure TypeScript.
import { longDay, pad } from '../format';

/** A Ramadan period of a Hijri year. `start` is the calendar date of the first day (YYYY-MM-DD). */
export type RamadanPeriod = { hijriYear: number; start: string; days: 29 | 30 };
/** How many days the user moves the proposed start. */
export type Shift = -1 | 0 | 1;

// 1 Ramadan and its length for each Hijri year from FIRST_YEAR, from ICU's Umm al-Qura calendar
// (Node 24, ICU 78: Intl.DateTimeFormat 'en-u-ca-islamic-umalqura'). Hermes support for that calendar
// depends on the platform, so the dates are tabulated instead of computed on the phone.
// shortcut: the table stops at 1500 (2077); extend it from ICU before then.
const FIRST_YEAR = 1440;
const UMM_AL_QURA = [
  '2019-05-06/29', '2020-04-24/30', '2021-04-13/30', '2022-04-02/30', '2023-03-23/29',
  '2024-03-11/30', '2025-03-01/29', '2026-02-18/30', '2027-02-08/29', '2028-01-28/29',
  '2029-01-16/29', '2030-01-05/30', '2030-12-26/29', '2031-12-16/29', '2032-12-04/30',
  '2033-11-23/30', '2034-11-12/30', '2035-11-01/30', '2036-10-21/29', '2037-10-10/30',
  '2038-09-30/29', '2039-09-19/30', '2040-09-08/29', '2041-08-28/30', '2042-08-17/30',
  '2043-08-06/30', '2044-07-26/29', '2045-07-16/29', '2046-07-05/30', '2047-06-25/29',
  '2048-06-13/30', '2049-06-02/30', '2050-05-22/30', '2051-05-12/29', '2052-04-30/30',
  '2053-04-20/29', '2054-04-09/30', '2055-03-30/29', '2056-03-18/29', '2057-03-07/29',
  '2058-02-24/30', '2059-02-14/29', '2060-02-04/29', '2061-01-23/30', '2062-01-12/30',
  '2063-01-01/30', '2063-12-21/30', '2064-12-10/29', '2065-11-29/30', '2066-11-19/29',
  '2067-11-09/29', '2068-10-28/29', '2069-10-17/29', '2070-10-06/29', '2071-09-25/29',
  '2072-09-14/29', '2073-09-03/30', '2074-08-24/29', '2075-08-13/30', '2076-08-01/30',
  '2077-07-21/30',
];

const PROPOSALS: RamadanPeriod[] = UMM_AL_QURA.map((entry, i) => {
  const [start, days] = entry.split('/');
  return { hijriYear: FIRST_YEAR + i, start, days: Number(days) as 29 | 30 };
});

/** The local calendar date of `d` (YYYY-MM-DD). */
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** `day` plus `n` calendar days. */
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
/** The last day of the Ramadan period. */
export const lastDay = (p: RamadanPeriod) => addDays(p.start, p.days - 1);

/**
 * The Umm al-Qura proposal for the Ramadan in progress on `now`'s local day, or else the next one. A year
 * already confirmed is in progress until its confirmed last day.
 */
export function nextRamadan(now: Date, confirmed: RamadanPeriod[] = []): RamadanPeriod | undefined {
  const today = dayOf(now);
  return PROPOSALS.find((p) => lastDay(confirmed.find((c) => c.hijriYear === p.hijriYear) ?? p) >= today);
}

/** The proposal moved as the user asks, or undefined when its end would move by more than one day. */
export function shiftRamadan(proposal: RamadanPeriod, shift: Shift, days: 29 | 30): RamadanPeriod | undefined {
  const endShift = shift + days - proposal.days;
  return Math.abs(endShift) <= 1 ? { ...proposal, start: addDays(proposal.start, shift), days } : undefined;
}

/** The confirmed Ramadan period that `now`'s local day falls in. Only confirmed periods count. */
export function ramadanPeriodOn(confirmed: RamadanPeriod[], now: Date): RamadanPeriod | undefined {
  const today = dayOf(now);
  return confirmed.find((p) => p.start <= today && today <= lastDay(p));
}

/** How many days before the proposed start the user is asked to confirm the Ramadan period. */
const CONFIRMATION_DAYS_BEFORE = 3;

/** Local midnight of a calendar date. */
export const dateOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The notification asking to confirm the next Ramadan period, until it is confirmed. */
export function ramadanConfirmationNotifications(
  confirmed: RamadanPeriod[],
  now: Date,
): { at: Date; title: string; body: string }[] {
  const next = nextRamadan(now, confirmed);
  if (!next || confirmed.some((p) => p.hijriYear === next.hijriYear)) return [];
  const at = dateOf(addDays(next.start, -CONFIRMATION_DAYS_BEFORE));
  at.setHours(10);
  if (at <= now) return [];
  return [
    {
      at,
      title: 'Confirmer la Ramadan period',
      body: `Début proposé le ${longDay(dateOf(next.start))}. Confirme ou décale les dates dans les Réglages.`,
    },
  ];
}
