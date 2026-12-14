import { safeStorage } from '../system/settings';
import { loadPins } from './dock';

/** The dock's pins, shared because the app grid hides pinned apps (appDisplay.js _loadApps). */
export const dock = $state({ pins: loadPins(safeStorage()) });
