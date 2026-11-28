import { nearestCity, searchCities } from './cities';

describe('searchCities', () => {
  it('finds a city by the start of its name, ignoring accents and case', () => {
    expect(searchCities('fes').map((c) => c.name)).toEqual(['Fès']);
    expect(searchCities(' SAINT-é').map((c) => c.country)).toEqual(['FR']);
  });

  it('finds nothing for an empty text', () => {
    expect(searchCities('  ')).toEqual([]);
  });
});

describe('nearestCity', () => {
  it('gives the closest listed city and its country', () => {
    expect(nearestCity({ latitude: 48.8, longitude: 2.13 })).toMatchObject({ name: 'Paris', country: 'FR' }); // Versailles
    expect(nearestCity({ latitude: 33.97, longitude: -6.85 })).toMatchObject({ name: 'Rabat', country: 'MA' });
  });
});
