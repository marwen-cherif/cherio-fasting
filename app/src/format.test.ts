import { parseClock } from './format';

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
