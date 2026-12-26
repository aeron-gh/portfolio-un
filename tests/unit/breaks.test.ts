import { describe, expect, test } from 'bun:test';
import { BreakClock, say, span, type Kind, type Rule } from '../../src/desktop/system/breaks';

const MOVE: Rule = { every: 1800, length: 300 };
const EYES: Rule = { every: 1200, length: 20 };
const T = 1_000_000;
function clock(rules: Partial<Record<Kind, Rule>>) {
  const c = new BreakClock();
  c.set(rules, T);
  return c;
}

describe('BreakClock', () => {
  test('is off without reminders, and a break is due after its interval', () => {
    const c = clock({ movement: MOVE });
    expect(c.state).toBe('active');
    expect(c.wake(T)).toBe(1800);
    c.update(T + 1799);
    expect(c.state).toBe('active');
    c.update(T + 1800);
    expect([c.state, c.kind]).toEqual(['due', 'movement']);
    c.set({}, T + 1801);
    expect(c.state).toBe('off');
  });
  test('a pause as long as a break is one, also when none is due', () => {
    const c = clock({ movement: MOVE, eyesight: EYES });
    c.idle(T + 110);
    expect(c.state).toBe('idle');
    c.active(T + 120); // since T + 100: 20 seconds, enough for the eyes only
    expect(c.next(T + 120)).toEqual({ kind: 'eyesight', at: T + 1320 });
    c.set({ movement: MOVE }, T + 121);
    expect(c.next(T + 121).at).toBe(T + 1800);
  });
  test('nobody there while a break is due takes it, and its end is counted from the time it was due', () => {
    const c = clock({ movement: MOVE });
    c.update(T + 1800);
    c.idle(T + 1830);
    expect([c.state, c.wake(T + 1830)]).toEqual(['in-break', 270]);
    c.update(T + 2100);
    expect(c.state).toBe('idle');
    c.active(T + 2130);
    expect([c.state, c.next(T + 2130).at]).toEqual(['active', T + 2130 + 1800]);
  });
  test('coming back too early leaves the break as it is, as the real one does', () => {
    const c = clock({ movement: MOVE });
    c.update(T + 1800);
    c.idle(T + 1830);
    c.active(T + 1900);
    expect(c.state).toBe('in-break');
  });
  test('of two that are due the longer one counts', () => {
    const c = clock({ movement: MOVE, eyesight: EYES });
    expect(c.next(T + 1800)).toEqual({ kind: 'movement', at: T + 1800 });
    expect(c.next(T + 1300)).toEqual({ kind: 'eyesight', at: T + 1200 });
  });
  test('Delay gives three more minutes, Skip a whole interval, and both only to what is due', () => {
    const c = clock({ movement: MOVE, eyesight: EYES });
    c.update(T + 1200);
    c.delay(T + 1200);
    expect([c.state, c.next(T + 1200)]).toEqual(['active', { kind: 'eyesight', at: T + 1380 }]);
    c.update(T + 1380);
    c.skip(T + 1400);
    expect(c.next(T + 1400)).toEqual({ kind: 'movement', at: T + 1800 });
  });
  test('a changed schedule counts from the last break, a new reminder from now', () => {
    const c = clock({ movement: MOVE });
    c.set({ movement: { every: 1200, length: 60 }, eyesight: EYES }, T + 600);
    expect(c.next(T + 600)).toEqual({ kind: 'movement', at: T + 1200 });
    c.skip(T + 1200);
    expect(c.next(T + 1200)).toEqual({ kind: 'eyesight', at: T + 1800 });
  });
});

describe('what is said', () => {
  test('two minutes before a movement break, never before an eyesight one', () => {
    const c = clock({ movement: MOVE });
    expect(say(c, 'off', T)).toEqual({ again: 1680 });
    expect(say(c, 'active', T + 1680).notice).toEqual({ title: 'Movement Break Soon', body: 'It will be time for a break in 2 minutes', actions: ['Delay', 'Skip'] });
    expect(say(c, 'active', T + 1700)).toEqual({});
    expect(say(clock({ eyesight: EYES }), 'active', T + 1080)).toEqual({});
  });
  test('when it is due, and each minute after the first that it is overdue', () => {
    const c = clock({ eyesight: EYES });
    c.update(T + 1200);
    expect(say(c, 'active', T + 1200)).toEqual({
      notice: { title: 'Time for an Eyesight Break', body: 'Take a break from the screen. Look at least 6 meters away for at least 20 seconds', actions: ['Delay', 'Take'] },
      again: 60,
    });
    expect(say(c, 'due', T + 1230)).toEqual({});
    expect(say(c, 'due', T + 1270)).toEqual({ notice: { title: 'Break Overdue', body: 'You were due to take a break 1 minute ago', actions: ['Delay', 'Take'] }, again: 50 });
  });
  test('during a break the time that is left, and nothing once it is over', () => {
    const c = clock({ movement: MOVE });
    c.update(T + 1800);
    c.idle(T + 1810);
    expect(say(c, 'due', T + 1810)).toEqual({ notice: { title: 'Movement Break in Progress', body: 'Continue moving around for 4 minutes', actions: [] }, again: 10 });
    expect(say(c, 'in-break', T + 2050).notice?.body).toBe('Continue moving around for 50 seconds');
    expect(say(c, 'in-break', T + 2100).notice).toBeNull();
    c.active(T + 2200);
    expect(say(c, 'in-break', T + 2200).notice).toBeNull();
  });
  test('one unit only', () => {
    expect([1, 59, 60, 119, 3600, 90000].map(span)).toEqual(['1 second', '59 seconds', '1 minute', '1 minute', '1 hour', '1 day']);
  });
});
