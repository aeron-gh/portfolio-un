// Typing in the big digits of the Date & Time window (cc-timelike-entry.c). Pure (unit-tested).
export type Time = { hour: number; minute: number };

/** The text is "09∶05", so place 2 is the sign between. A digit takes the place of the one after the cursor. */
export function typeDigit({ hour, minute }: Time, place: number, digit: number, h24: boolean): Time {
  if (place === 0) hour = (hour % 10) + digit * 10;
  else if (place === 1) hour = Math.floor(hour / 10) * 10 + digit;
  else if (place === 3) minute = (minute % 10) + digit * 10;
  else if (place === 4) minute = Math.floor(minute / 10) * 10 + digit;
  return { hour: Math.min(h24 ? 23 : 12, Math.max(h24 ? 0 : 1, hour)), minute: Math.min(59, minute) };
}

/** One up or down. Each part goes round by itself and never moves the other. */
export function step({ hour, minute }: Time, part: 'hour' | 'minute', by: 1 | -1, h24: boolean): Time {
  if (part === 'minute') return { hour, minute: (minute + by + 60) % 60 };
  return { hour: h24 ? (hour + by + 24) % 24 : ((hour - 1 + by + 12) % 12) + 1, minute };
}

/** The hour as the digits show it, and back. */
export const shownHour = (hour: number, h24: boolean): number => (h24 ? hour : hour % 12 || 12);
export const realHour = (shown: number, h24: boolean, pm: boolean): number => (h24 ? shown : (shown % 12) + (pm ? 12 : 0));
