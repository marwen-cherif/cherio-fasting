// Cities known offline, so a city can be typed without GPS permission or network (the platform geocoders need both).
// shortcut: a fixed list, the nearest listed city gives the country; add cities when users ask for theirs.
import type { Position } from './prayerTimes';

export type City = Position & { name: string; country: string };

const c = (name: string, country: string, latitude: number, longitude: number): City => ({ name, country, latitude, longitude });

export const CITIES: City[] = [
  c('Paris', 'FR', 48.86, 2.35),
  c('Marseille', 'FR', 43.3, 5.37),
  c('Lyon', 'FR', 45.76, 4.84),
  c('Toulouse', 'FR', 43.6, 1.44),
  c('Nice', 'FR', 43.7, 7.27),
  c('Nantes', 'FR', 47.22, -1.55),
  c('Strasbourg', 'FR', 48.57, 7.75),
  c('Montpellier', 'FR', 43.61, 3.88),
  c('Bordeaux', 'FR', 44.84, -0.58),
  c('Lille', 'FR', 50.63, 3.06),
  c('Rennes', 'FR', 48.11, -1.68),
  c('Reims', 'FR', 49.26, 4.03),
  c('Saint-Étienne', 'FR', 45.44, 4.39),
  c('Le Havre', 'FR', 49.49, 0.11),
  c('Toulon', 'FR', 43.12, 5.93),
  c('Grenoble', 'FR', 45.19, 5.72),
  c('Dijon', 'FR', 47.32, 5.04),
  c('Angers', 'FR', 47.47, -0.55),
  c('Nîmes', 'FR', 43.84, 4.36),
  c('Clermont-Ferrand', 'FR', 45.78, 3.08),
  c('Le Mans', 'FR', 48.0, 0.2),
  c('Tours', 'FR', 47.39, 0.69),
  c('Limoges', 'FR', 45.83, 1.26),
  c('Metz', 'FR', 49.12, 6.18),
  c('Nancy', 'FR', 48.69, 6.18),
  c('Mulhouse', 'FR', 47.75, 7.34),
  c('Perpignan', 'FR', 42.7, 2.9),
  c('Besançon', 'FR', 47.24, 6.02),
  c('Orléans', 'FR', 47.9, 1.9),
  c('Rouen', 'FR', 49.44, 1.1),
  c('Caen', 'FR', 49.18, -0.37),
  c('Brest', 'FR', 48.39, -4.49),
  c('Amiens', 'FR', 49.89, 2.3),
  c('Avignon', 'FR', 43.95, 4.81),
  c('Poitiers', 'FR', 46.58, 0.34),
  c('Pau', 'FR', 43.3, -0.37),
  c('Bayonne', 'FR', 43.49, -1.47),
  c('Ajaccio', 'FR', 41.93, 8.74),
  c('Casablanca', 'MA', 33.57, -7.59),
  c('Rabat', 'MA', 34.02, -6.84),
  c('Marrakech', 'MA', 31.63, -8.01),
  c('Fès', 'MA', 34.03, -5.0),
  c('Tanger', 'MA', 35.76, -5.83),
  c('Meknès', 'MA', 33.9, -5.55),
  c('Oujda', 'MA', 34.68, -1.91),
  c('Agadir', 'MA', 30.42, -9.6),
  c('Alger', 'DZ', 36.75, 3.06),
  c('Oran', 'DZ', 35.7, -0.63),
  c('Constantine', 'DZ', 36.37, 6.61),
  c('Annaba', 'DZ', 36.9, 7.77),
  c('Sétif', 'DZ', 36.19, 5.41),
  c('Tlemcen', 'DZ', 34.88, -1.32),
  c('Tunis', 'TN', 36.81, 10.18),
  c('Sfax', 'TN', 34.74, 10.76),
  c('Sousse', 'TN', 35.83, 10.64),
  c('Bruxelles', 'BE', 50.85, 4.35),
  c('Liège', 'BE', 50.63, 5.57),
  c('Anvers', 'BE', 51.22, 4.4),
  c('Genève', 'CH', 46.2, 6.14),
  c('Lausanne', 'CH', 46.52, 6.63),
  c('Zurich', 'CH', 47.38, 8.54),
  c('Luxembourg', 'LU', 49.61, 6.13),
  c('Amsterdam', 'NL', 52.37, 4.9),
  c('Londres', 'GB', 51.51, -0.13),
  c('Berlin', 'DE', 52.52, 13.4),
  c('Francfort', 'DE', 50.11, 8.68),
  c('Madrid', 'ES', 40.42, -3.7),
  c('Barcelone', 'ES', 41.39, 2.17),
  c('Rome', 'IT', 41.9, 12.5),
  c('Milan', 'IT', 45.46, 9.19),
  c('Istanbul', 'TR', 41.01, 28.98),
  c('Le Caire', 'EG', 30.04, 31.24),
  c('Dakar', 'SN', 14.72, -17.47),
  c('Montréal', 'CA', 45.5, -73.57),
  c('New York', 'US', 40.71, -74.01),
];

const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Listed cities whose name starts with `text`, accents and case ignored. */
export const searchCities = (text: string) => (fold(text) ? CITIES.filter((city) => fold(city.name).startsWith(fold(text))) : []);

/** The listed city closest to `position` (flat-earth distance: fine to pick the nearest). */
export function nearestCity({ latitude, longitude }: Position): City {
  const distance = (city: City) =>
    (city.latitude - latitude) ** 2 + ((city.longitude - longitude) * Math.cos((latitude * Math.PI) / 180)) ** 2;
  return CITIES.reduce((best, city) => (distance(city) < distance(best) ? city : best));
}
