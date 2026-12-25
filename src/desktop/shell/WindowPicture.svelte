<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // A small picture of a window, with the room for its shadow (_createWindowClone).
  import type { Win } from '../wm/windows';
  import { copyOf, previewSize, shadowOf } from './window-copy';

  let { win, size }: { win: Win; size: number } = $props();
  const p = $derived(previewSize(win.rect.w, win.rect.h, shadowOf(win), size, size));
</script>

<span class="picture" inert aria-hidden="true" style="width: {p.w}px; height: {p.h}px; --scale: {p.scale}; --x: {p.x}px; --y: {p.y}px" {@attach copyOf(win.id)}></span>

<style>
  .picture { position: relative; display: block; isolation: isolate; }
  .picture > :global(.window) { transform: scale(var(--scale)) translate(var(--x), var(--y)); }
</style>
