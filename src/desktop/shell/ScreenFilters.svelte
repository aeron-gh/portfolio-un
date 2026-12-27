<script lang="ts">
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { session } from '../system/session.svelte';
  import { settings } from '../system/settings.svelte';
  import { dimFor } from './status';

  const dim = $derived(dimFor(settings.brightness));
  const greeter = session.state === 'login'; // it has the brightness only: the rest is the visitor's
  let Extras = $state.raw<Component>();
  $effect(() => {
    if (greeter) return;
    if (settings.nightLight || prefs.access || prefs.eyesightBreaks || prefs.movementBreaks || prefs.dailyLimit) import('./ScreenExtras.svelte').then((m) => (Extras = m.default));
  });
</script>

{#if Extras}<Extras />{/if}
{#if dim > 0}<div class="dim" style:opacity={dim} aria-hidden="true"></div>{/if}

<style>
  .dim { position: fixed; inset: 0; z-index: 1000; pointer-events: none; background: #000; }
</style>
