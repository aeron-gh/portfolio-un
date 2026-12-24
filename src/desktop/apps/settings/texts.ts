// The texts the Settings pages make up (gnome-control-center 50.3). Pure (unit-tested).
import type { BatteryReading } from '../../system/battery';

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** cc_util_time_to_string_text: whole minutes, or seconds when it is less than one. */
export function duration(seconds: number): string {
  if (seconds < 60) return count(seconds, 'second');
  const minutes = Math.round(seconds / 60);
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h && count(h, 'hour'), m && count(m, 'minute')].filter(Boolean).join(' ');
}
export const days = (n: number): string => count(n, 'day');
/** org.gnome.desktop.session idle-delay, as Power and Screen Lock offer it. */
export const BLANK_DELAYS = [60, 120, 180, 240, 300, 480, 600, 720, 900];

/** get_details_string (cc-battery-row.c), with the time left. A browser with no battery to read has a full one. */
export function batteryDetails(b: BatteryReading | null, seconds = Infinity): string {
  const percent = b ? Math.round(b.level * 100) : 100;
  if (!b || (b.charging && percent === 100)) return 'Fully charged';
  if (!seconds || seconds === Infinity) return b.charging ? 'Charging' : 'Discharging';
  const minutes = Math.round(seconds / 60);
  const time = minutes ? duration(minutes * 60) : 'Unknown time';
  if (b.charging) return `${time} until fully charged`;
  return percent < 20 ? `Caution: ${time} remaining` : `${time} remaining`;
}

const ASPECTS: Record<number, string> = { 10: '1∶1', 12: '5∶4', 13: '4∶3', 15: '3∶2', 16: '16∶10', 17: '16∶9', 18: '9∶5', 23: '21∶9', 35: '32∶9' };

/** make_resolution_string (cc-display-settings.c). */
export function resolution(width: number, height: number): string {
  const aspect = ASPECTS[Math.floor((Math.max(width, height) * 10) / Math.min(width, height))];
  return `${width} × ${height}${aspect ? ` (${aspect})` : ''}`;
}

/** mutter's scales for a monitor: quarters from 1 to 4, while 800 × 480 still fits. */
export function scales(width: number, height: number): number[] {
  const out = [1];
  for (let s = 1.25; s <= 4 && width / s >= 800 && height / s >= 480; s += 0.25) out.push(s);
  return out;
}

export const ADMIN_TEXT = 'Administrators have extra abilities, including adding and removing users, changing login settings, and removing software. Parental controls cannot be applied to administrators.';
export const AUTO_LOGIN_TEXT = 'Automatic login opens the user account when the device starts, without requiring authentication. Authentication is still required at other times, such as when unlocking the screen.';
