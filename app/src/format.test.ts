import { counterParts, parseClock, relativeDay } from './format';

describe('parseClock', () => {
  it.each([
    ['19:00', { hour: 19, minute: 0 }],
    ['7:30', { hour: 7, minute: 30 }],
    ['7h30', { hour: 7, minute: 30 }],
    ['19h', { hour: 19, minute: 0 }],
    [' 00:05 ', { hour: 0, minute: 5 }],
  ])('reads %p', (text, expected) => expect(parseClock(text)).toEqual(expected));

  it.each(['24:00', '19:60', '19', 'abc', '', '1:5'])('rejects %p', (text) =>
    expect(parseClock(text)).toBeUndefined(),
  );
});

describe('relativeDay', () => {
  const now = new Date(2026, 10, 28, 10, 0);
  it.each([
    [new Date(2026, 10, 28, 23, 59), "aujourd'hui"],
    [new Date(2026, 10, 29, 0, 0), 'demain'],
    [new Date(2026, 10, 27, 19, 0), 'hier'],
  ])('names %p', (d, expected) => expect(relativeDay(d, now)).toBe(expected));

  it('writes other days with the weekday, and the year only when it changes', () => {
    expect(relativeDay(new Date(2026, 10, 21), now)).not.toMatch(/2026/);
    expect(relativeDay(new Date(2025, 10, 21), now)).toMatch(/2025/);
  });

  it('counts calendar days across a DST change', () => {
    expect(relativeDay(new Date(2026, 2, 30, 1, 0), new Date(2026, 2, 29, 23, 0))).toBe('demain');
  });
});

describe('counterParts', () => {
  it('splits hours and minutes, with the seconds apart', () =>
    expect(counterParts((15 * 3600 + 42 * 60 + 7) * 1000)).toEqual({ big: '15', unit: 'h', rest: '42', seconds: '07' }));
  it('shows minutes under an hour', () =>
    expect(counterParts((48 * 60 + 12) * 1000)).toEqual({ big: '48', unit: 'min', rest: '', seconds: '12' }));
});
