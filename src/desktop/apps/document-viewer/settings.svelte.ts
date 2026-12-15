// The org.gnome.Papers settings every window shares: night-mode, kept between visits.
import { safeStorage } from '../../system/settings';

const KEY = 'ubuntu.papers.v1';
const store = safeStorage();

function read(): boolean {
  try {
    return JSON.parse(store?.getItem(KEY) ?? 'null')?.night === true;
  } catch {
    return false;
  }
}

export const papers = $state({ night: read() });

export function setNight(on: boolean): void {
  papers.night = on;
  try {
    store?.setItem(KEY, JSON.stringify({ night: on }));
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}
