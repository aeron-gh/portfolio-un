/** org.gnome.desktop.interface: clock-show-weekday, clock-show-date and clock-show-seconds. */
export type ClockParts = { weekday?: boolean; date?: boolean; seconds?: boolean };

/** The clock as gnome-desktop's wall clock prints it: "%a %b %-e_%R:%S" (24 h) or "%a %b %-e_%l:%M:%S %p", where "_"
 *  becomes an en space and %l pads a one-digit hour with a blank. `bar` is the top bar's text; `time` is trimmed, as the
 *  lock screen shows it. clock24 null = the visitor's locale decides. */
export function formatClock(now: Date, clock24: boolean | null, locale?: string, show: ClockParts = {}): { date: string; time: string; bar: string } {
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(now);
  const h24 = clock24 ?? uses24h(locale);
  const second = show.seconds ? '2-digit' : undefined;
  const time = h24
    ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second, hourCycle: 'h23' }).format(now)
    : new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', second, hour12: true }).format(now).replace(/^0(?=\d\D)/, '');
  const blank = !h24 && /^\d\D/.test(time) ? ' ' : '';
  const weekday = show.weekday ? `${new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(now)} ` : '';
  return { date, time, bar: `${weekday}${show.date === false ? '' : `${date}\u2002`}${blank}${time}` };
}

export function uses24h(locale?: string): boolean {
  const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h23' || cycle === 'h24';
}

/** How far a time zone is ahead of UTC at a moment, in milliseconds. */
export function zoneOffset(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(at);
  const m = /([+-])(\d\d):(\d\d)/.exec(parts.find((p) => p.type === 'timeZoneName')!.value); // "GMT+05:30", or "GMT" alone
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000 : 0;
}

/** A moment moved so that getHours() and the others tell the zone's time. null = the browser's zone. */
export const inZone = (at: number, zone: string | null): Date =>
  new Date(zone ? at + zoneOffset(zone, at) + new Date(at).getTimezoneOffset() * 60_000 : at);

export function isZone(zone: unknown): zone is string {
  try {
    return typeof zone === 'string' && !!new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    return false;
  }
}
