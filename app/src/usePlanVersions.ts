import { loadPlanVersions } from './storage/plans';
import { useStored } from './useStored';

/** Plan versions from storage, reloaded each time the screen gets focus. `undefined` while loading. */
export const usePlanVersions = () => useStored(loadPlanVersions)[0];
