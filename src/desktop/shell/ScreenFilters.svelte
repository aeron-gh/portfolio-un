<script lang="ts">
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { settings } from '../system/settings.svelte';
  import { dimFor } from './status';

  const dim = $derived(dimFor(settings.brightness));
  let NightLight = $state.raw<Component>();
  $effect(() => {
    if (settings.nightLight) import('./NightLight.svelte').then((m) => (NightLight = m.default));
  });
  let Wellbeing = $state.raw<Component>();
  $effect(() => {
    if (prefs.eyesightBreaks || prefs.movementBreaks || prefs.dailyLimit) import('./WellbeingWatch.svelte').then((m) => (Wellbeing = m.default));
  });
</script>

{#if NightLight}<NightLight />{/if}
{#if Wellbeing}<Wellbeing />{/if}
{#if dim > 0}<div class="dim" style:opacity={dim} aria-hidden="true"></div>{/if}

<style>
  .dim { position: fixed; inset: 0; z-index: 1000; pointer-events: none; background: #000; }
</style>
