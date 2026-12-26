<script lang="ts">
  // What the first download leaves out: Night Light, and the messages of the Wellbeing page.
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { settings } from '../system/settings.svelte';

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
