<svelte:options css="injected" />

<script lang="ts">
  // The break reminders: BreakDispatcher and BreakNotificationSource in breakManager.js. Loaded when one is turned on.
  import { onMount, untrack } from 'svelte';
  import { onInput } from '../system/activity';
  import { BreakClock, IDLE, say, type Action, type Kind, type Rule, type State } from '../system/breaks';
  import { announce, dismiss, notifications, notify } from '../system/notifications.svelte';
  import { play } from '../system/play';
  import { prefs } from '../system/prefs.svelte';
  import { launch } from '../wm/wm.svelte';
  import icon from '../apps/settings/icons/org.gnome.Settings-wellbeing-symbolic.svg?url';
  import complete from '../assets/sounds/complete.oga?url';

  const clock = new BreakClock();
  const now = () => Date.now() / 1000;
  // GLib's timers in seconds are always a bit late, so "in 2 minutes" is rounded down to 1.
  const after = (seconds: number, f: () => void) => setTimeout(f, seconds * 1000 + 50);
  let was: State = 'off';
  let due = 0;
  let message: string | null = null;
  let dark = $state(0); // counts the times the screen went dark, 0 while it is not
  let idling: ReturnType<typeof setTimeout> | undefined;
  let waking: ReturnType<typeof setTimeout> | undefined;
  let telling: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    const rules: Partial<Record<Kind, Rule>> = {};
    if (prefs.eyesightBreaks) rules.eyesight = { every: 1200, length: 20 };
    if (prefs.movementBreaks) rules.movement = { every: prefs.movementEvery * 60, length: prefs.movementLength * 60 };
    untrack(() => (clock.set(rules, now()), follow()));
  });

  /** After each step of the clock: a new state, or another time for the next break. */
  function follow() {
    const t = now();
    clock.update(t); // a touch at the very second a break is due takes the place of the timer below
    const { at } = clock.next(t);
    if (clock.state !== was || at !== due) {
      tell();
      if (was === 'in-break' && clock.state !== 'in-break' && clock.state !== 'off' && prefs.breakSounds) void play(complete);
      if (clock.state === 'in-break') dark++;
      else if (clock.state !== 'due') dark = 0;
      [was, due] = [clock.state, at];
    }
    clearTimeout(waking);
    const wake = clock.wake(t);
    if (wake) waking = after(wake, follow);
  }

  function tell() {
    const { notice, again } = say(clock, was, now());
    if (again) {
      clearTimeout(telling);
      telling = after(again, tell);
    }
    if (notice === null) drop();
    else if (notice) {
      const old = notifications.list.find((n) => n.id === message);
      if (!old) message = notify({ app: 'wellbeing', appName: 'Wellbeing', icon, ...notice, act });
      else {
        Object.assign(old, notice, { time: Date.now(), acknowledged: notifications.banner === old });
        if (!old.acknowledged && !notifications.queue.includes(old.id)) announce(old.id);
      }
    }
  }
  function drop() {
    if (message) dismiss(message);
    message = null;
  }

  function act(what: string) {
    if (what === 'open') return void launch('settings', { page: 'wellbeing' });
    drop();
    if (what === 'Take') return void dark++; // nobody can be made to leave, so the screen says it
    if ((what as Action) === 'Delay') clock.delay(now());
    else clock.skip(now());
    follow();
  }

  function rest() {
    clearTimeout(idling);
    idling = after(IDLE, () => {
      if (document.querySelector('iframe:hover')) return rest(); // a frame keeps its events to itself
      clock.idle(now());
      follow();
    });
  }
  onMount(() => {
    rest();
    const off = onInput(() => {
      rest();
      clock.active(now());
      follow();
    });
    return () => (off(), drop(), clearTimeout(idling), clearTimeout(waking), clearTimeout(telling));
  });
</script>

{#key dark}{#if dark}<div class="break" aria-hidden="true"></div>{/if}{/key}

<style>
  /* BRIGHTNESS_FACTOR .6 after BRIGHTNESS_FADE_TIME_SECONDS 3, ease-out-quad. It ends at once. */
  .break { position: fixed; inset: 0; z-index: 1000; pointer-events: none; background: #000; opacity: .4; animation: darken 3s cubic-bezier(.5, 1, .89, 1); }
  @keyframes darken { from { opacity: 0; } }
</style>
