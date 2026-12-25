// The times of the Wellbeing page (cc-wellbeing-panel.c, cc-break-schedule-row.c), in minutes. Pure (unit-tested).
export type Schedule = { length: number; every: number };

const SCHEDULES: Schedule[] = [
  { length: 1, every: 20 },
  { length: 2, every: 20 },
  { length: 3, every: 30 },
  { length: 5, every: 30 },
];

/** cc_util_time_to_string_text: "8 hours", "1 hour 15 minutes". */
export function durationText(minutes: number): string {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  return [h && part(h, 'hour'), (m || !h) && part(m, 'minute')].filter(Boolean).join(' ');
}

/** A schedule that is set but not in the list is added to it, in its place. */
export function schedules(own: Schedule): Schedule[] {
  if (SCHEDULES.some((s) => s.length === own.length && s.every === own.every)) return SCHEDULES;
  return [...SCHEDULES, own].sort((a, b) => a.length - b.length || a.every - b.every);
}

/** CcDurationEditor's limits: at least a minute, and the field ends at 23:59. */
export const clampLimit = (minutes: number): number => Math.min(1439, Math.max(1, Math.round(minutes) || 1));
