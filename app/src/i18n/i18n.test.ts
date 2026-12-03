import i18n from 'i18next';
import { errorText, hm, hours, relativeDay } from '.';

beforeAll(() => i18n.changeLanguage('fr'));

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

describe('in English', () => {
  beforeAll(() => i18n.changeLanguage('en'));
  afterAll(() => i18n.changeLanguage('fr'));

  it('writes the error codes and the decimals the English way', () => {
    expect(errorText({ code: 'endBeforeStart' })).toBe('The end must be after the start.');
    expect(hm(16 * 3_600_000 + 42 * 60_000)).toBe('16h 42');
    expect(hours(90)).toBe('1.5');
  });
});

describe('en français', () => {
  it('writes the error codes and the decimals the French way', () => {
    expect(errorText({ code: 'malformed', table: 'settings' })).toBe('Un enregistrement de settings est mal formé.');
    expect(errorText({ code: 'endBeforeStart' })).toBe('La fin doit être après le début.');
    expect(errorText({ code: 'overlap', start: new Date(2026, 10, 23, 19, 10) })).toMatch(/^Un jeûne ne peut pas chevaucher un autre jeûne/);
    expect(hm(23 * 3_600_000 + 5 * 60_000 + 59_000)).toBe('23 h 05');
    expect(hours(90)).toBe('1,5');
  });
});

describe('the menu of Home', () => {
  afterAll(() => i18n.changeLanguage('fr'));

  it.each([
    ['fr', 'Ouvrir le menu', 'Fermer le menu'],
    ['en', 'Open menu', 'Close menu'],
  ])('has spoken labels in %s', (language, open, close) => {
    i18n.changeLanguage(language);
    expect(i18n.t('menu.open')).toBe(open);
    expect(i18n.t('menu.close')).toBe(close);
  });
});
