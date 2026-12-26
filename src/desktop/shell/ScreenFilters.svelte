<script lang="ts">
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { settings } from '../system/settings.svelte';
  import { dimFor } from './status';

  const dim = $derived(dimFor(settings.brightness));
  let Extras = $state.raw<Component>();
  $effect(() => {
    if (settings.nightLight || prefs.access || prefs.eyesightBreaks || prefs.movementBreaks || prefs.dailyLimit) import('./ScreenExtras.svelte').then((m) => (Extras = m.default));
  });
</script>

{#if Extras}<Extras />{/if}
{#if dim > 0}<div class="dim" style:opacity={dim} aria-hidden="true"></div>{/if}

<style>
  .dim { position: fixed; inset: 0; z-index: 1000; pointer-events: none; background: #000; }
</style>
