<!-- unlockDialog.js and screenShield.js: the clock, the password and the notifications, over the blurred wallpaper. -->
<svelte:options css="injected" />

<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { quadOut } from 'svelte/easing';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { Env } from '../env';
  import { icon } from '../shell/panel-icons';
  import { panel } from '../shell/panel.svelte';
  import TopBar from '../shell/TopBar.svelte';
  import { input, onInput } from '../system/activity';
  import { formatClock } from '../system/clock';
  import { endSession } from '../system/end-session.svelte';
  import { inUse } from '../system/locale.svelte';
  import { groupByApp } from '../system/notifications';
  import { notifications } from '../system/notifications.svelte';
  import { prefs } from '../system/prefs.svelte';
  import { dispatch, session } from '../system/session.svelte';
  import { settings, wallNow } from '../system/settings.svelte';
  import { wallpaper } from '../system/wallpaper.svelte';
  import AuthPrompt from './AuthPrompt.svelte';

  /** byHand: not locked by the idle timer. It slides in, and the screen turns off after it. */
  let { env, byHand }: { env: Env; byHand: boolean } = $props();
  let prompt = $state(0); // 0 while the clock shows; each opening has its own number, so its entry is new and focused
  let count = 0;
  let typed = '';
  let hint = $state(false);
  let black = $state(false);
  let pointer = $state(false); // hidden until it moves
  let spent = false; // the click that turns the screen on, or closes a menu, does nothing else
  let now = $state(wallNow());
  const time = $derived(formatClock(now, settings.clock24, inUse.tag, { seconds: settings.clockSeconds }).time);
  const day = $derived(now.toLocaleDateString(inUse.tag, { weekday: 'long', month: 'long', day: 'numeric' }));
  const date = $derived(/^\w+, \w+ \d+$/.test(day) ? day.replace(',', '') : day); // "%A %B %-d" has no comma
  const picture = $derived(wallpaper(env) ?? ''); // url() asks for nothing
  const touch = matchMedia('(pointer: coarse)').matches;
  const groups = $derived(prefs.lockScreenNotifications ? groupByApp(notifications.list.filter((n) => !n.acknowledged)) : []);

  const ms = (n: number) => (prefersReducedMotion.current ? 0 : n);
  const slide = (_: Element, on: boolean) => ({ duration: on ? ms(250) : 0, easing: quadOut, css: (_t: number, u: number) => `translate: 0 ${u * -100}%` });
  /** FADE_OUT_SCALE and FADE_OUT_TRANSLATION. */
  const cross = (_: Element, from: number) => ({ duration: ms(300), easing: quadOut, css: (t: number, u: number) => `opacity: ${t}; transform: translateY(${u * from}px) scale(${0.3 + 0.7 * t})` });

  onMount(() => {
    const tick = setInterval(() => (now = wallNow()), 1000);
    let timers: ReturnType<typeof setTimeout>[] = [];
    const rest = () => {
      black = false;
      timers.forEach(clearTimeout);
      timers = [setTimeout(() => (hint = true), 4000), setTimeout(() => (prompt = 0), 120_000)];
    };
    rest();
    const dark = byHand && !endSession.suspended ? setTimeout(() => (black = true), ms(550)) : undefined; // CURTAIN_SLIDE_TIME and MANUAL_FADE_TIME
    const { x, y } = input;
    const off = onInput((e) => {
      if (input.x !== x || input.y !== y) pointer = true;
      if (e.type !== 'pointermove') spent = black || !!panel.open;
      rest();
    });
    return () => {
      off();
      clearInterval(tick);
      [...timers, dark].forEach(clearTimeout);
    };
  });
  // A new notification turns the screen on.
  $effect(() => {
    if (groups.length) untrack(() => (black = false));
  });

  function onkeydown(e: KeyboardEvent) {
    if (session.state !== 'lock' || panel.open) return; // sliding away, or a menu has the keys
    if (!prompt) {
      if (e.key === 'Shift' || e.key === 'CapsLock') return; // these leave the clock there
      typed = '';
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!/^F\d/.test(e.key)) e.preventDefault(); // the entry has the focus now: the browser would type it, or unlock with Enter
        if (e.key.length === 1 && e.key !== ' ') typed = e.key; // the entry starts with it
      }
      prompt = ++count;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      prompt = 0;
    }
  }
  function open(e: Event) {
    if (spent || prompt || (e.target as Element).closest('.panel')) return;
    typed = '';
    prompt = ++count;
  }
  let down = 0;
  function unlock() {
    (document.activeElement as HTMLElement | null)?.blur(); // the keys go to the desktop while this slides away
    dispatch('unlock');
  }
</script>

<svelte:window {onkeydown} />

<div
  class="lock"
  class:pointer
  role="presentation"
  in:slide|global={byHand}
  out:slide|global={true}
  onclick={open}
  onwheel={(e) => !panel.open && (e.deltaY < 0 ? (prompt = 0) : e.deltaY > 0 && open(e))}
  ontouchstart={(e) => (down = e.touches[0].clientY)}
  ontouchend={(e) => down - e.changedTouches[0].clientY > 50 && open(e)}
>
  <div class="lock-bg" style:background-image={`url(${picture})`}></div>
  <div class="blur"></div>
  <TopBar mode="lock" />
  <div class="room"></div>
  <div class="stack">
    {#if !prompt}
      <div class="lock-clock" transition:cross={-200}>
        <div class="lock-time">{time}</div>
        <div class="lock-date">{date}</div>
        <p class="lock-hint" class:shown={hint}>{touch ? 'Swipe up to unlock' : 'Click or press a key to unlock'}</p>
      </div>
    {/if}
    {#each prompt ? [prompt] : [] as n (n)}
      <div class="lock-prompt" transition:cross={200}><AuthPrompt {typed} onanswer={unlock} /></div>
    {/each}
  </div>
  {#if groups.length}
    <div class="notes">
      {#each groups as g (g.app)}
        <div class="note">
          <span class="sym" style:--icon={`url(${g.icon.includes('/') ? g.icon : icon(g.icon)})`}></span>
          <span class="from">{g.appName}</span>
          {#if g.notices.length > 1}<span class="count">{g.notices.length}</span>{/if}
        </div>
      {/each}
    </div>
  {/if}
  <div class="off" class:on={black}></div>
</div>

<style>
  /* The column is a pixel off the middle: Clutter cuts half pixels off, a browser rounds them up. */
  .lock { position: fixed; inset: 0; z-index: 200; display: flex; flex-direction: column; align-items: center; padding-right: 1px; background: #000; color: #f2f2f2; overflow: hidden; touch-action: none; }
  .lock:not(.pointer) { cursor: none; }
  .lock-bg { position: absolute; inset: 0; background: center / cover; }
  /* Shell.BlurEffect: radius 90, brightness .65. Blurring what is behind keeps the colours at the screen's edges. */
  .blur { position: absolute; inset: 0; -webkit-backdrop-filter: blur(45px) brightness(.65); backdrop-filter: blur(45px) brightness(.65); }
  /* UnlockDialogLayout: a third down, higher when there is no room. */
  .room { flex: 0 1000 33.333%; min-height: 10%; }
  .stack { position: relative; flex: none; display: grid; justify-items: center; width: 367px; }
  .stack > div { grid-area: 1 / 1; }
  .lock-clock { display: flex; flex-direction: column; align-items: center; gap: 29px; white-space: nowrap; }
  .lock-time, .lock-date { margin-left: -1px; }
  .lock-time { font-size: 96px; font-variant-numeric: tabular-nums; }
  .lock-date { height: 33px; padding-top: 1px; font-size: 1.818em; }
  .lock-hint { margin-top: 29px; padding: 6px 18px; opacity: 0; transition: opacity 300ms var(--ease); }
  .lock-hint.shown { opacity: 1; }
  .notes { position: relative; flex: 0 1 auto; display: grid; gap: 6px; width: 399px; min-height: 0; margin-top: auto; padding: 12px; overflow-y: auto; scrollbar-width: none; }
  .note { display: flex; align-items: center; height: 56px; padding: 0 16px; border-radius: 16px; background: rgb(242 242 242 / .1); }
  .note .sym { width: 32px; height: 32px; margin-right: 12px; }
  .from { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count { padding: 0 12px; border-radius: 999px; background: rgb(242 242 242 / .1); }
  .off { position: absolute; inset: 0; z-index: 400; background: #000; opacity: 0; visibility: hidden; }
  .off.on { opacity: 1; visibility: visible; cursor: none; transition: opacity 300ms var(--ease); }
</style>
