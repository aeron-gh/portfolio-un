<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // The shade behind the tiling list: over all windows but the tiled ones, and gone without a fade.
  import { quadOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import { wm } from './wm.svelte';

  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
</script>

<div class="tiling-shade" style="left: {wm.area.x}px; top: {wm.area.y}px; width: {wm.area.w}px; height: {wm.area.h}px" in:fade={{ duration, easing: quadOut }}></div>

<style>
  .tiling-shade { position: absolute; z-index: 99999; background: #000; opacity: calc(180 / 255); }
</style>
