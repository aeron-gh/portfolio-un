// Night Light as gnome-settings-daemon runs it (gsd-night-light-manager.c). Pure (unit-tested).

/** The screen's own white, in kelvin: no tint. */
export const DAYLIGHT = 6500;

/** gsd_night_light_frac_day_is_between, hours of the day; equal ends mean the whole day. */
function between(hour: number, start: number, end: number): boolean {
  if (end <= start) end += 24;
  if (hour < start && hour < end) hour += 24;
  return hour >= start && hour < end;
}

/** The colour temperature at an hour: it warms up in the hour before `from` and cools down in the hour before `to`. */
export function temperatureAt(hour: number, from: number, to: number, night: number): number {
  const span = Math.abs(to - from);
  const smear = Math.min(1, span, 24 - span);
  if (!between(hour, from - smear, to)) return DAYLIGHT;
  if (smear < 0.01) return night;
  const mix = (part: number) => night + (DAYLIGHT - night) * part;
  if (between(hour, from - smear, from)) return mix(1 - (hour - (from - smear)) / smear);
  if (between(hour, to - smear, to)) return mix((hour - (to - smear)) / smear);
  return night;
}

// colord's black body colours (D65, Planckian): green and blue against a full red, straight between these.
const BODY: [kelvin: number, green: number, blue: number][] = [
  [1700, 0.477, 0], [1900, 0.519, 0], [2000, 0.544, 0.087], [2200, 0.587, 0.184], [2700, 0.676, 0.348], [3200, 0.745, 0.478],
  [3700, 0.801, 0.589], [4200, 0.845, 0.685], [4700, 0.883, 0.769], [5500, 0.939, 0.881], [DAYLIGHT, 1, 1],
];

/** What the screen's colours are multiplied by. */
export function tint(kelvin: number): string {
  const k = Math.min(DAYLIGHT, Math.max(BODY[0][0], kelvin));
  const i = Math.max(1, BODY.findIndex(([at]) => at >= k));
  const [[k0, g0, b0], [k1, g1, b1]] = [BODY[i - 1], BODY[i]];
  const part = (k - k0) / (k1 - k0);
  const byte = (a: number, b: number) => Math.round(255 * (a + (b - a) * part));
  return `rgb(255 ${byte(g0, g1)} ${byte(b0, b1)})`;
}
