import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { nearestCity, searchCities } from './engine/cities';
import { methodForCountry, PRAYER_METHODS, prayerTimes, roundPosition, type PrayerMethod } from './engine/prayerTimes';
import { clock } from './format';
import { t } from './i18n';
import { rescheduleNotifications } from './notifications';
import { Button, Chip, Field, Row, Text } from './ui';
import { loadPrayerSettings, MAX_IMSAK_OFFSET_MINUTES, savePlace, savePrayerSetting, type Place, type PrayerSettings } from './storage/settings';

const METHODS = Object.keys(PRAYER_METHODS) as PrayerMethod[];
// Names of countries are translated; the other methods are proper names.
const TRANSLATED = { morocco: 'prayer.morocco', algeria: 'prayer.algeria', tunisia: 'prayer.tunisia' } as const;
const methodLabel = (m: PrayerMethod) => (m in TRANSLATED ? t(TRANSLATED[m as keyof typeof TRANSLATED]) : PRAYER_METHODS[m].label);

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
      Alert.alert(t('common.settingNotSaved'), String(e));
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
      if (!granted) return Alert.alert(t('prayer.denied'), t('prayer.typeInstead'));
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const near = nearestCity(coords);
      await choosePlace({ latitude: coords.latitude, longitude: coords.longitude, name: t('prayer.near', { city: near.name }), country: near.country });
    } catch (e) {
      Alert.alert(t('prayer.noGps'), `${t('prayer.typeInstead')} (${String(e)})`);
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
      <Text variant="heading">{t('prayer.title')}</Text>
      <Text>{place ? place.name : t('prayer.noPlace')}</Text>
      {today && <Text variant="strong">{t('prayer.today', { imsak: clock(today.imsak), maghrib: clock(today.maghrib) })}</Text>}
      <Button
        variant="secondary"
        label={locating ? t('prayer.locating') : t('prayer.useGps')}
        onPress={locate}
        disabled={locating}
      />
      <Field value={query} onChangeText={setQuery} placeholder={t('prayer.typeCity')} accessibilityLabel={t('prayer.city')} autoCorrect={false} />
      <Row>
        {matches.slice(0, 5).map((city) => (
          <Chip key={city.name} label={`${city.name} (${city.country})`} selected={false} onPress={() => choosePlace(city)} role="radio" />
        ))}
      </Row>
      {query.trim() !== '' && matches.length === 0 && <Text variant="small">{t('prayer.unknownCity')}</Text>}

      <Text variant="label">{t('prayer.method')}</Text>
      <Row>
        <Chip
          label={t('prayer.byCountry', { method: methodLabel(methodForCountry(place?.country)) })}
          selected={!method}
          onPress={() => update({ method: undefined }, () => savePrayerSetting('method', null))}
          role="radio"
        />
        {METHODS.map((id) => (
          <Chip
            key={id}
            label={methodLabel(id)}
            selected={method === id}
            onPress={() => update({ method: id }, () => savePrayerSetting('method', id))}
            role="radio"
          />
        ))}
      </Row>

      <Text variant="label">{t('prayer.imsakOffset', { minutes: imsakOffsetMinutes })}</Text>
      <Row>
        <Button small variant="secondary" label="−" accessibilityLabel={t('prayer.minuteLess')} onPress={() => setOffset(Math.max(0, imsakOffsetMinutes - 1))} />
        <Button
          small
          variant="secondary"
          label="+"
          accessibilityLabel={t('prayer.minuteMore')}
          onPress={() => setOffset(Math.min(MAX_IMSAK_OFFSET_MINUTES, imsakOffsetMinutes + 1))}
        />
      </Row>
    </>
  );
}
