// When a break is due and what is said about it: breakManager.js of gnome-shell 50. Times in seconds. Pure (unit-tested).
export type Kind = 'eyesight' | 'movement';
export type Rule = { every: number; length: number };
export type State = 'off' | 'active' | 'idle' | 'in-break' | 'due';
export type Action = 'Delay' | 'Skip' | 'Take';
export type Notice = { title: string; body: string; actions: Action[] };

export const IDLE = 10; // MIN_BREAK_LENGTH_SECONDS: only a pause this long is one
const SOON = 120; // BREAK_UPCOMING_NOTIFICATION_TIME_SECONDS
const OVERDUE = 60; // BREAK_OVERDUE_TIME_SECONDS
const DELAY = 180; // delay-seconds, the same for both kinds
const KINDS: Kind[] = ['eyesight', 'movement'];

export class BreakClock {
  state: State = 'off';
  /** The break that is due or taken, and when it was due. */
  kind: Kind | null = null;
  start = 0;
  #rules = new Map<Kind, Rule>();
  #ends = new Map<Kind, number>();
  #idleFrom = 0; // 0: somebody is there

  /** Other reminders, or other times for them. A new kind counts from now. */
  set(rules: Partial<Record<Kind, Rule>>, now: number): void {
    for (const kind of KINDS) {
      const rule = rules[kind];
      if (!rule) (this.#rules.delete(kind), this.#ends.delete(kind));
      else {
        if (!this.#rules.has(kind)) this.#ends.set(kind, now);
        this.#rules.set(kind, rule);
      }
    }
    if (!this.#rules.size) return this.#become('off', null, 0), void (this.#idleFrom = 0);
    if (this.state === 'off') this.#become('active', null, 0);
    this.update(now);
  }

  /** Nobody has touched anything for IDLE seconds. */
  idle(now: number): void {
    if (this.state === 'off' || this.#idleFrom) return;
    this.#idleFrom = now - IDLE;
    this.update(now);
  }

  /** Somebody is back. A pause as long as a break was one, due or not. */
  active(now: number): void {
    if (!this.#idleFrom) return;
    for (const [kind, rule] of this.#rules) if (now - this.#idleFrom >= rule.length) this.#ends.set(kind, now);
    this.#idleFrom = 0;
    this.update(now);
  }

  /** The kind that is due, the longest of several, or the next one. */
  next(now: number): { kind: Kind | null; at: number } {
    let [longest, at]: [number, number] = [0, 0];
    let kind: Kind | null = null;
    for (const [k, rule] of this.#rules) {
      const due = this.#ends.get(k)! + rule.every;
      if (due <= now) {
        at = due;
        if (!longest || rule.length > longest) [longest, kind] = [rule.length, k];
      } else if (!at || at > due) [at, kind] = [due, k];
    }
    return { kind, at };
  }

  lengthOf(kind: Kind | null): number {
    return (kind && this.#rules.get(kind)?.length) || 0;
  }

  update(now: number): void {
    if (this.state === 'off') return;
    const { kind, at } = this.next(now);
    const due = kind !== null && at <= now;
    if (this.#idleFrom) {
      const taking = due && at + this.lengthOf(kind) > now;
      const to = taking ? 'in-break' : 'idle';
      if (this.state !== to) this.#become(to, kind, taking ? at : 0);
    } else if (!due) {
      if (this.state !== 'active') this.#become('active', null, 0);
    } else if (this.state === 'active') this.#become('due', kind, at);
  }

  /** Seconds until time alone can change the state, 0 for never. */
  wake(now: number): number {
    const { kind, at } = this.next(now);
    const to = at > now ? at : this.#idleFrom ? at + this.lengthOf(kind) : 0;
    return to > now ? Math.ceil(to - now) : 0;
  }

  delay(now: number): void {
    for (const [kind, rule] of this.#rules) {
      const end = this.#ends.get(kind)!;
      if (end + rule.every <= now) this.#ends.set(kind, end + DELAY);
    }
    this.update(now);
  }

  skip(now: number): void {
    for (const [kind, rule] of this.#rules) if (this.#ends.get(kind)! + rule.every <= now) this.#ends.set(kind, now);
    this.update(now);
  }

  #become(state: State, kind: Kind | null, start: number): void {
    [this.state, this.kind, this.start] = [state, kind, start];
  }
}

/** _formatTimeSpan: one unit, rounded down. */
export function span(seconds: number): string {
  const [n, unit] = seconds < 60 ? [seconds, 'second'] : seconds < 3600 ? [seconds / 60, 'minute'] : seconds < 86400 ? [seconds / 3600, 'hour'] : [seconds / 86400, 'day'];
  const whole = Math.floor(n);
  return `${whole} ${unit}${whole === 1 ? '' : 's'}`;
}

/** Seconds until span() says something else. */
const untilNext = (seconds: number) => Math.ceil(seconds < 60 ? 1 : seconds < 3600 ? 60 - (seconds % 60) : (60 - ((seconds / 60) % 60)) * 60);

/**
 * BreakNotificationSource: the message for this moment. Undefined leaves the one that is there, null takes it away.
 * `again` is when to ask next, in seconds. `before` is the state at the last change.
 */
export function say(clock: BreakClock, before: State, now: number): { notice?: Notice | null; again?: number } {
  const { state, kind } = clock;
  if (state === 'off') return { notice: null };
  if (state === 'active') {
    if (before === 'in-break') return { notice: null };
    const next = clock.next(now);
    const left = next.at - now;
    if (next.kind !== 'movement' || Math.ceil(left) < SOON) return {}; // notify-upcoming is off for eyesight
    if (left > SOON) return { again: Math.ceil(left - SOON) };
    return { notice: { title: 'Movement Break Soon', body: `It will be time for a break in ${span(left)}`, actions: ['Delay', 'Skip'] } };
  }
  if (state === 'in-break') {
    const left = clock.lengthOf(kind) - (now - clock.start);
    if (left < 1) return { notice: null };
    const [title, body] = kind === 'movement' ? ['Movement Break in Progress', 'Continue moving around for'] : ['Eyesight Break in Progress', 'Continue looking away for'];
    return { notice: { title, body: `${body} ${span(left)}`, actions: [] }, again: untilNext(left) };
  }
  if (state === 'due') {
    const next = clock.next(now);
    const ago = now - next.at;
    const actions: Action[] = ['Delay', 'Take'];
    if (ago >= OVERDUE) return { notice: { title: 'Break Overdue', body: `You were due to take a break ${span(ago)} ago`, actions }, again: untilNext(ago) };
    // "Break Interrupted" is left out: no step leads from a break to here, in the real one neither.
    if (before !== 'active' && before !== 'off') return {};
    const length = span(clock.lengthOf(next.kind));
    const [title, body] =
      next.kind === 'movement'
        ? ['Time for a Movement Break', `Take a break from the device and move around for ${length}`]
        : ['Time for an Eyesight Break', `Take a break from the screen. Look at least 6 meters away for at least ${length}`];
    return { notice: { title, body, actions }, again: OVERDUE };
  }
  return {};
}
