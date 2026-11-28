import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { nearestCity, searchCities } from './engine/cities';
import { methodForCountry, PRAYER_METHODS, prayerTimes, roundPosition, type PrayerMethod } from './engine/prayerTimes';
import { clock } from './format';
import { rescheduleNotifications } from './notifications';
import { Button, Chip, Field, Row, Text } from './ui';
import { loadPrayerSettings, MAX_IMSAK_OFFSET_MINUTES, savePlace, savePrayerSetting, type Place, type PrayerSettings } from './storage/settings';

const METHODS = Object.entries(PRAYER_METHODS) as [PrayerMethod, { label: string }][];

/** Settings for the position, the calculation method and the Imsak offset, with today's Imsak and maghrib. */
export function PrayerTimesSection() {
  const [settings, setSettings] = useState<PrayerSettings>();
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  useEffect(() => {
    loadPrayerSettings().then(setSettings);
  }, []);
  if (!settings) return null;

  const update = async (change: Partial<PrayerSettings>, write: () => Promise<void>) => {
    const before = settings;
    setSettings({ ...settings, ...change });
    try {
      await write();
      rescheduleNotifications(); // ADR-0002: a change of position reschedules (Ramadan Fasts will depend on it)
    } catch (e) {
      setSettings(before);
      Alert.alert("Le réglage n'a pas pu être enregistré", String(e));
    }
  };
  const choosePlace = (chosen: Place) => {
    const place = { ...chosen, ...roundPosition(chosen) };
    setQuery('');
    return update({ place }, () => savePlace(place));
  };

  const locate = async () => {
    setLocating(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return Alert.alert('Position refusée', 'Tape le nom de ta ville à la place.');
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const near = nearestCity(coords);
      await choosePlace({ latitude: coords.latitude, longitude: coords.longitude, name: `Près de ${near.name}`, country: near.country });
    } catch (e) {
      Alert.alert("Le GPS n'est pas disponible", `Tape le nom de ta ville à la place. (${String(e)})`);
    } finally {
      setLocating(false);
    }
  };

  const { place, method, imsakOffsetMinutes } = settings;
  const matches = searchCities(query);
  const effectiveMethod = method ?? methodForCountry(place?.country);
  const today = place && prayerTimes(place, new Date(), effectiveMethod, imsakOffsetMinutes);
  const setOffset = (minutes: number) =>
    update({ imsakOffsetMinutes: minutes }, () => savePrayerSetting('imsakOffsetMinutes', minutes));

  return (
    <>
      <Text variant="heading">Horaires de prière</Text>
      <Text>{place ? place.name : 'Aucune position'}</Text>
      {today && <Text variant="strong">{`Aujourd'hui : Imsak ${clock(today.imsak)} · maghrib ${clock(today.maghrib)}`}</Text>}
      <Button
        variant="secondary"
        label={locating ? 'Recherche de la position…' : 'Utiliser ma position (GPS)'}
        onPress={locate}
        disabled={locating}
      />
      <Field value={query} onChangeText={setQuery} placeholder="Ou tape ta ville" accessibilityLabel="Ville" autoCorrect={false} />
      <Row>
        {matches.slice(0, 5).map((city) => (
          <Chip key={city.name} label={`${city.name} (${city.country})`} selected={false} onPress={() => choosePlace(city)} role="radio" />
        ))}
      </Row>
      {query.trim() !== '' && matches.length === 0 && <Text variant="small">Ville inconnue : choisis la grande ville la plus proche.</Text>}

      <Text variant="label">Méthode de calcul</Text>
      <Row>
        <Chip
          label={`Selon le pays (${PRAYER_METHODS[methodForCountry(place?.country)].label})`}
          selected={!method}
          onPress={() => update({ method: undefined }, () => savePrayerSetting('method', null))}
          role="radio"
        />
        {METHODS.map(([id, { label }]) => (
          <Chip
            key={id}
            label={label}
            selected={method === id}
            onPress={() => update({ method: id }, () => savePrayerSetting('method', id))}
            role="radio"
          />
        ))}
      </Row>

      <Text variant="label">{`Imsak : ${imsakOffsetMinutes} min avant le fajr`}</Text>
      <Row>
        <Button small variant="secondary" label="−" accessibilityLabel="Une minute de moins" onPress={() => setOffset(Math.max(0, imsakOffsetMinutes - 1))} />
        <Button
          small
          variant="secondary"
          label="+"
          accessibilityLabel="Une minute de plus"
          onPress={() => setOffset(Math.min(MAX_IMSAK_OFFSET_MINUTES, imsakOffsetMinutes + 1))}
        />
      </Row>
    </>
  );
}
