<svelte:options css="injected" />

<script module lang="ts">
  import { type Saved } from '../system/day-use';
  import { safeStorage } from '../system/settings';

  const KEY = 'ubuntu.day-use.v1';
  const store = safeStorage();
  function load(): Saved | null {
    try {
      const s = JSON.parse(store?.getItem(KEY) ?? 'null');
      return typeof s?.day === 'number' && typeof s.used === 'number' ? s : null;
    } catch {
      return null;
    }
  }
  let kept = load();
  // ponytail: with no limit set nothing is counted, so the first one takes the time since the page was opened as used
  let since: number | null = (Date.now() - performance.now()) / 1000;
</script>

<script lang="ts">
  // The daily limit: TimeLimitsDispatcher and TimeLimitsNotificationSource in timeLimitsManager.js.
  import { onMount, untrack } from 'svelte';
  import { clampLimit } from '../apps/settings/wellbeing';
  import { onInput } from '../system/activity';
  import { DayUse } from '../system/day-use';
  import { dismiss } from '../system/notifications.svelte';
  import { prefs } from '../system/prefs.svelte';
  import { launch } from '../wm/wm.svelte';
  import { tellAgain } from './wellbeing-message';

  const SOON = 600; // LIMIT_UPCOMING_NOTIFICATION_TIME_SECONDS
  const now = () => Date.now() / 1000;
  let use = new DayUse(kept, since ?? now(), now());
  let reached = $state(false);
  let left = 0; // at the last look, 0 before the first one
  let message: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    void [prefs.dailyLimit, prefs.dailyLimitLength, prefs.screenTime];
    untrack(look);
  });

  function look() {
    clearTimeout(timer);
    if (!prefs.screenTime) use = new DayUse(null, now(), now()); // _deleteTransitions
    if (!prefs.dailyLimit || !prefs.screenTime) {
      [reached, left] = [false, 0];
      save();
      return drop();
    }
    if (document.querySelector('iframe:hover')) use.touch(now()); // a frame keeps its events to itself
    const before = left;
    left = clampLimit(prefs.dailyLimitLength) * 60 - use.used(now());
    if (left > SOON) drop();
    else if (left > SOON - 5 && before > SOON) tell('Screen Time Limit in 10 Minutes', 'Your screen time limit is approaching');
    else if (left <= 0 && !reached) tell('Screen Time Limit Reached', 'It’s time to stop using the device');
    reached = left <= 0;
    // Once a minute the use is saved, and the day may end.
    const next = left > SOON ? left - SOON : left > 0 ? left : 60;
    timer = setTimeout(look, Math.min(60, Math.max(1, next)) * 1000 + 50);
    save();
  }

  function save() {
    kept = prefs.screenTime ? use.saved(now()) : null;
    try {
      if (kept) store?.setItem(KEY, JSON.stringify(kept));
      else store?.removeItem(KEY);
    } catch {
      /* storage full: counted for this visit */
    }
  }
  function tell(title: string, body: string) {
    message = tellAgain(message, { app: 'daily-limit', title, body, act: (what) => what === 'open' && void launch('settings', { page: 'wellbeing' }) });
  }
  function drop() {
    if (message) dismiss(message);
    message = null;
  }

  onMount(() => {
    const off = onInput(() => use.touch(now()));
    addEventListener('pagehide', save);
    return () => {
      off();
      removeEventListener('pagehide', save);
      clearTimeout(timer);
      save();
      since = null; // the next login starts anew from what is kept
      drop();
    };
  });
</script>

{#if reached && prefs.limitGrayscale}<div class="grey" aria-hidden="true"></div>{/if}

<style>
  /* Clutter.DesaturateEffect: only the colour goes, in GRAYSCALE_FADE_TIME_SECONDS 3, ease-out-quad. */
  .grey { position: fixed; inset: 0; z-index: 1000; pointer-events: none; background: #808080; mix-blend-mode: saturation; animation: fade-out 3s cubic-bezier(.5, 1, .89, 1); }
  @keyframes fade-out { from { opacity: 0; } }
</style>
