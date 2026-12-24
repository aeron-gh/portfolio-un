<svelte:options css="injected" />

<script lang="ts">
  // The warm layer over the screen. It loads when Night Light is first turned on, and stays for the fade back.
  import { devices } from '../system/devices.svelte';
  import { DAYLIGHT, temperatureAt, tint } from '../system/night-light';
  import { night } from '../system/night-light.svelte';
  import { prefs } from '../system/prefs.svelte';
  import { settings } from '../system/settings.svelte';

  let now = $state(new Date());
  $effect(() => {
    const t = setInterval(() => (now = new Date()), 60_000); // GSD_NIGHT_LIGHT_POLL_TIMEOUT
    return () => clearInterval(t);
  });
  const scheduled = $derived(settings.nightLight ? temperatureAt(now.getHours() + now.getMinutes() / 60, prefs.nightFrom, prefs.nightTo, prefs.nightTemperature) : DAYLIGHT);
  const kelvin = $derived(night.preview ? prefs.nightTemperature : scheduled);
  $effect(() => {
    devices.nightLight = scheduled < DAYLIGHT;
  });

  // Turned on while it is dark, the first colour is white too, and warms from there.
  let colour = $state(tint(DAYLIGHT));
  let gone = $state(true);
  $effect(() => {
    const to = tint(kelvin);
    if (kelvin < DAYLIGHT) gone = false;
    const frame = requestAnimationFrame(() => (colour = to));
    return () => cancelAnimationFrame(frame);
  });
</script>

{#if !gone}<div class="night-light" style:background-color={colour} ontransitionend={() => (gone = kelvin === DAYLIGHT)} aria-hidden="true"></div>{/if}

<style>
  /* The colour ramp scales green and blue down, as multiply does. A change takes five seconds (GSD_NIGHT_LIGHT_SMOOTH_SMEAR). */
  .night-light { position: fixed; inset: 0; z-index: 1000; pointer-events: none; mix-blend-mode: multiply; transition: background-color 5s linear; }
</style>
