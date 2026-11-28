import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/** A value from storage, reloaded each time the screen gets focus, and on `reload()`. `undefined` while loading. */
export function useStored<T>(load: () => Promise<T>) {
  const [value, setValue] = useState<T>();
  const reload = useCallback(() => load().then(setValue), [load]);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      load().then((v) => active && setValue(v));
      return () => {
        active = false;
      };
    }, [load]),
  );
  return [value, reload] as const;
}
