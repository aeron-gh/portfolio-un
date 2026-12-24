// The reactive copy of prefs.ts, for the parts that load when they are needed.
import { loadPrefs, PREFS_KEY, type Prefs } from './prefs';
import { safeStorage } from './settings';

const store = safeStorage();

export const prefs: Prefs = $state(loadPrefs(store));

export function updatePrefs(patch: Partial<Prefs>): void {
  Object.assign(prefs, patch);
  try {
    store?.setItem(PREFS_KEY, JSON.stringify($state.snapshot(prefs)));
  } catch {
    /* storage full: kept for this visit */
  }
}
