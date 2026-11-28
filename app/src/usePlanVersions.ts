import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { loadPlanVersions, type StoredPlanVersion } from './storage/plans';

/** Plan versions from storage, reloaded each time the screen gets focus. `undefined` while loading. */
export function usePlanVersions() {
  const [versions, setVersions] = useState<StoredPlanVersion[]>();
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadPlanVersions().then((v) => active && setVersions(v));
      return () => {
        active = false;
      };
    }, []),
  );
  return versions;
}
