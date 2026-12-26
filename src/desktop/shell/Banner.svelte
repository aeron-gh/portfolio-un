<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import MessageCard from './MessageCard.svelte';
  import { middleShift } from '../wm/wm.svelte';
  import { input, onInput } from '../system/activity';
  import { bannerDone, notifications } from '../system/notifications.svelte';
  import { panel } from './panel.svelte';

  // messageTray.js: it drops in below the top bar, stays 4 s once it has arrived, and opens under the pointer.
  // With nobody there it stays until 2 s after somebody is back.
  const notice = notifications.banner!;
  let root = $state<HTMLElement>();
  let leaving = $state(false);
  let expanded = $state(false);
  let present = Date.now() - input.at <= 1000; // IDLE_TIME
  let arrived = false;
  let inside = false;
  let longer = false; // it came up under the pointer: more time, and it does not open by itself
  let timer: ReturnType<typeof setTimeout> | undefined;
  let left: ReturnType<typeof setTimeout> | undefined;
  let last = { ...input };

  function wait(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(expired, ms);
  }
  function expired() {
    timer = undefined;
    const { x, y } = last;
    last = { ...input };
    // On its way to the message, or moving over it.
    if ((input.y < y - 10 && !root!.matches(':hover')) || (longer && !left && (input.x !== x || input.y !== y))) return wait(1000);
    hide();
  }
  function hide() {
    if (present && arrived && !timer && !inside) leaving = true;
  }
  function ended(e: AnimationEvent) {
    if (e.target !== root) return;
    if (leaving) return bannerDone();
    arrived = true;
    wait(4000);
  }

  function entered() {
    clearTimeout(left);
    left = undefined;
    if (longer) return;
    inside = expanded = true;
  }
  function gone() {
    const from = { ...input };
    const over = () => {
      const near = Math.abs(input.x - from.x) < 20 && Math.abs(input.y - from.y) < 20;
      if (near && from.x > -1) return (from.x = -99), void (left = setTimeout(over, 600)); // once more
      left = undefined;
      longer = inside = false;
      clearTimeout(timer);
      timer = undefined;
      hide();
    };
    left = setTimeout(over, longer ? 600 : 200);
  }

  onMount(() => {
    if (panel.open === 'date-menu') return bannerDone(); // bannerBlocked: the list there shows it
    const [x, y] = [input.x - root!.offsetLeft - middleShift(), input.y - 36];
    longer = x >= 0 && y >= 0 && x < root!.offsetWidth && y < root!.offsetHeight;
    const off = onInput(() => {
      if (present) return;
      present = true;
      if (arrived) wait(2000);
    });
    return () => (off(), clearTimeout(timer), clearTimeout(left));
  });

  // Closed, opened or taken back: it is gone at once.
  $effect(() => {
    if (!notifications.list.some((n) => n.id === notice.id)) untrack(bannerDone);
  });
  // A message that changed shows itself again.
  const first = notice.time;
  $effect(() => {
    if (notice.time === first) return;
    leaving = false;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      root!.animate({ scale: [.9, 1] }, { duration: 200, easing: 'cubic-bezier(.175, .885, .32, 1.275)' });
    if (arrived) wait(4200);
  });
</script>

<div class="banner-area" class:blocked={panel.open === 'date-menu'} style:translate="{middleShift()}px 0">
  <div class="notification-banner" class:leaving role="alert" bind:this={root} onanimationend={ended} onpointerenter={entered} onpointerleave={gone}>
    <MessageCard {notice} now={notice.time} banner {expanded} />
  </div>
</div>

<style>
  .banner-area { position: fixed; top: 32px; left: 0; right: 0; z-index: 450; display: grid; justify-items: center; pointer-events: none; }
  .banner-area.blocked { visibility: hidden; }
  /* .notification-banner: 34em inside its padding and border. It shows and hides in 200 ms, ease-out-back. */
  .notification-banner {
    width: calc(34em + 14px); max-width: calc(100vw - 8px); min-height: 64px; margin: 4px; border-radius: 16px; pointer-events: auto;
    box-shadow: var(--banner-shadow); animation: banner-in 200ms cubic-bezier(.175, .885, .32, 1.275) both;
  }
  .notification-banner.leaving { animation: banner-out 200ms cubic-bezier(.175, .885, .32, 1.275) both; }
  @keyframes banner-in { from { opacity: 0; translate: 0 -100%; scale: .9; } }
  @keyframes banner-out { to { opacity: 0; translate: 0 -100%; } }
</style>
