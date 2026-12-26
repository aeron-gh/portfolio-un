// How long the computer was used today: timeLimitsManager.js of gnome-shell 50. Times in seconds. Pure (unit-tested).
const AWAY = 300; // idle-delay: this long after the last touch nobody is there any more
const DAY_BEGINS = 3; // o'clock

/** When the day of this moment began. */
export function dayOf(now: number): number {
  const d = new Date(now * 1000);
  if (d.getHours() < DAY_BEGINS) d.setDate(d.getDate() - 1);
  return d.setHours(DAY_BEGINS, 0, 0, 0) / 1000;
}

export type Saved = { day: number; used: number };

export class DayUse {
  #day: number;
  #done = 0; // used before `from`
  #from: number;
  #last: number;

  /** `since`: from when on somebody has been there. */
  constructor(saved: Saved | null, since: number, now: number) {
    this.#day = dayOf(now);
    if (saved?.day === this.#day) this.#done = saved.used;
    this.#from = Math.max(since, this.#day);
    this.#last = now;
  }

  touch(now: number): void {
    if (now - this.#last > AWAY) [this.#done, this.#from] = [this.used(now), now];
    this.#last = now;
  }

  used(now: number): number {
    const day = dayOf(now);
    if (day > this.#day) [this.#day, this.#done, this.#from] = [day, 0, Math.max(this.#from, day)];
    return this.#done + Math.max(0, Math.min(now, this.#last + AWAY) - this.#from);
  }

  saved(now: number): Saved {
    const used = this.used(now);
    return { day: this.#day, used };
  }
}
