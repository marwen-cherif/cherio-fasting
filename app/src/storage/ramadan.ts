// SQLite storage of the confirmed Ramadan periods (a proposal is computed, never stored). Rows are ready
// for sync (ADR-0001): confirming new dates for a year sets the deleted flag on its old row.
import { randomUUID } from 'expo-crypto';
import { methodForCountry, prayerTimes } from '../engine/prayerTimes';
import { dayOf, type RamadanPeriod } from '../engine/ramadan';
import type { RamadanContext } from '../engine/schedule';
import { db } from './db';
import { loadPrayerSettings } from './settings';

type Row = { hijri_year: number; start: string; days: 29 | 30 };

export async function loadRamadanPeriods(): Promise<RamadanPeriod[]> {
  const rows = await (await db()).getAllAsync<Row>('SELECT * FROM ramadan_periods WHERE deleted = 0 ORDER BY hijri_year');
  return rows.map((r) => ({ hijriYear: r.hijri_year, start: r.start, days: r.days }));
}

/** Confirms the dates of the Ramadan period of its Hijri year, replacing the ones confirmed before. */
export async function confirmRamadanPeriod(period: RamadanPeriod, now = new Date()): Promise<void> {
  const database = await db();
  await database.withTransactionAsync(async () => {
    await database.runAsync(
      'UPDATE ramadan_periods SET deleted = 1, updated_at = ? WHERE deleted = 0 AND hijri_year = ?',
      now.getTime(),
      period.hijriYear,
    );
    await database.runAsync(
      'INSERT INTO ramadan_periods (id, hijri_year, start, days, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0)',
      randomUUID(),
      period.hijriYear,
      period.start,
      period.days,
      now.getTime(),
    );
  });
}

/**
 * What the engine needs to make the Ramadan Fasts: the confirmed periods, and Imsak and Iftar (maghrib)
 * computed from the position. `null` without a confirmed period or without a position: the Plan goes on.
 */
export async function loadRamadanContext(): Promise<RamadanContext | null> {
  const [periods, { place, method, imsakOffsetMinutes }] = await Promise.all([loadRamadanPeriods(), loadPrayerSettings()]);
  if (!place || periods.length === 0) return null;
  const chosen = method ?? methodForCountry(place.country);
  // The calendar and the streak ask for the same days again and again.
  const cache = new Map<string, { imsak: Date; iftar: Date }>();
  return {
    periods,
    times: (day) => {
      const key = dayOf(day);
      if (!cache.has(key)) {
        const t = prayerTimes(place, day, chosen, imsakOffsetMinutes);
        cache.set(key, { imsak: t.imsak, iftar: t.maghrib });
      }
      return cache.get(key)!;
    },
  };
}
