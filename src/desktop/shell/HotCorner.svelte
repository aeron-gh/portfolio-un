<svelte:options css="injected" />

<script lang="ts">
  // layout.js HotCorner: the pointer pushed into the top left corner opens or closes the Overview, with ripples.
  import { session } from '../system/session.svelte';
  import { drag } from '../wm/wm.svelte';
  import { toggleOverview } from './overview.svelte';

  const BARRIER = 32; // as long as the top bar is high, along both edges
  let times = $state(0);
  let last = -500;

  /** overview.js shouldToggleByCornerOrButton: not while a window is dragged, nor again within half a second. */
  function push() {
    if (session.state !== 'session' || drag.id || performance.now() - last < 500) return;
    last = performance.now();
    toggleOverview();
    times++;
  }
  // A page cannot feel a push against its edge, but it sees the pointer leave there.
  function left({ clientX: x, clientY: y }: MouseEvent) {
    if ((x <= 0 && y < BARRIER) || (y <= 0 && x < BARRIER)) push();
  }
</script>

<svelte:document onmouseleave={left} />

<div class="corner" onpointerenter={push}></div>
{#key times}
  {#if times}
    <!-- ripples.js playAnimation -->
    <i style="--from: .25; --to: 1.5; --o: 1; animation-duration: 830ms"></i>
    <i style="--from: 0; --to: 1.25; --o: .8367; animation-delay: 50ms"></i>
    <i style="--from: 0; --to: 1; --o: .5477; animation-delay: 350ms"></i>
  {/if}
{/key}

<style>
  .corner { position: fixed; left: 0; top: 0; z-index: 90; width: 1px; height: 1px; }
  /* Yaru's .ripple-box */
  i {
    position: fixed; left: 0; top: 0; z-index: 90; width: 52px; height: 52px; border-radius: 0 0 52px; pointer-events: none;
    background: rgb(255 255 255 / .2); box-shadow: 0 0 2px 2px rgb(255 255 255 / .2); transform-origin: 0 0;
    animation: fade 1s cubic-bezier(.11, 0, .5, 0) both, grow 1s cubic-bezier(.5, 1, .89, 1) both;
  }
  @keyframes fade { from { opacity: var(--o); } to { opacity: 0; } }
  @keyframes grow { from { scale: var(--from); } to { scale: var(--to); } }
</style>
