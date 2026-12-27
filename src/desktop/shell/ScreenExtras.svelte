<script lang="ts">
  // What the first download leaves out: Night Light, the messages of the Wellbeing page, and Accessibility.
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { settings } from '../system/settings.svelte';

  let NightLight = $state.raw<Component>();
  $effect(() => {
    if (settings.nightLight) import('./NightLight.svelte').then((m) => (NightLight = m.default));
  });
  let Access = $state.raw<Component>();
  $effect(() => {
    if (prefs.access) import('./AccessEffects.svelte').then((m) => (Access = m.default));
  });
  let Wellbeing = $state.raw<Component>();
  $effect(() => {
    if (prefs.eyesightBreaks || prefs.movementBreaks || prefs.dailyLimit) import('./WellbeingWatch.svelte').then((m) => (Wellbeing = m.default));
  });
</script>

{#if NightLight}<NightLight />{/if}
{#if Access}<Access />{/if}
{#if Wellbeing}<Wellbeing />{/if}
