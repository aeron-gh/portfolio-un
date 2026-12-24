<svelte:options css="injected" />

<script lang="ts">
  // The Night Light page: cc-night-light-page.blp and .c, night-light.css.
  // Its Schedule row is for location services, which a new Ubuntu has off: the times are always the ones below.
  import { uses24h } from '../../system/clock';
  import { inUse } from '../../system/locale.svelte';
  import { previewNight } from '../../system/night-light.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import Scale from '../adw/Scale.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  const on = $derived(settings.nightLight);
  const h24 = $derived(settings.clock24 ?? uses24h(inUse.tag));

  type End = 'nightFrom' | 'nightTo';
  const hour = (end: End) => Math.floor(prefs[end]);
  const minute = (end: End) => Math.round((prefs[end] % 1) * 60);
  /** The hour as the button shows it: 1 to 12 on a 12-hour clock. */
  const shown = (end: End) => (h24 ? hour(end) : hour(end) % 12 || 12);
  const setTime = (end: End, h: number, m: number) => updatePrefs({ [end]: ((h + 24) % 24) + m / 60 });
  const setHour = (end: End, h: number) => setTime(end, !h24 && hour(end) >= 12 ? h + 12 : h, minute(end)); // 11 AM and one more is 12 PM
  function setTemperature(kelvin: number) {
    updatePrefs({ nightTemperature: Math.trunc(kelvin) });
    previewNight();
  }
</script>

{#snippet time(end: End, name: string)}
  <span class="dim">{name}</span>
  <span class="spins">
    <SpinButton label="{name}, Hour" value={shown(end)} min={h24 ? 0 : 1} max={h24 ? 23 : 12} text={h24 ? String(shown(end)).padStart(2, '0') : String(shown(end))} disabled={!on} onchange={(h) => setHour(end, h)} />
    <span>:</span>
    <SpinButton label="{name}, Minute" value={minute(end)} min={0} max={59} text={String(minute(end)).padStart(2, '0')} disabled={!on} onchange={(m) => setTime(end, hour(end), m)} />
    {#if !h24}<button class="adw-button half" disabled={!on} onclick={() => setTime(end, hour(end) + 12, minute(end))}>{hour(end) >= 12 ? 'PM' : 'AM'}</button>{/if}
  </span>
{/snippet}

<Panel title="Night Light" from="Displays" {onback}>
  <PreferencesPage description="Night light makes the screen color warmer. This can help to prevent eye strain and sleeplessness.">
    <div class="adw-group">
      <div class="adw-boxed-list">
        <SwitchRow title="Night Light" checked={on} onchange={(nightLight) => updateSettings({ nightLight })} />
        <div class="adw-row times" aria-disabled={!on}>
          <span class="titles">Times</span>
          <span class="box">{@render time('nightFrom', 'From')}<span class="gap"></span>{@render time('nightTo', 'To')}</span>
        </div>
        <div class="adw-row temperature" aria-disabled={!on}>
          <span>Color Temperature</span>
          <Scale
            label="Color Temperature"
            value={prefs.nightTemperature}
            min={1700}
            max={4700}
            step={100}
            page={500}
            marks={[1700, 2700, 3700, 4700]}
            origin={false}
            inverted
            trough="linear-gradient(to right, rgb(255 225 196), rgb(255 122 0))"
            disabled={!on}
            onchange={setTemperature}
          />
        </div>
      </div>
    </div>
  </PreferencesPage>
</Panel>

<style>
  .dim { opacity: .55; }
  .box { display: flex; align-items: center; gap: 6px; margin: 12px 0; }
  .gap { width: 0; }
  .spins { display: flex; align-items: center; gap: 4px; }
  .half { min-width: 0; padding: 6px; }
  .temperature { flex-direction: column; align-items: stretch; gap: 6px; padding: 14px; line-height: 18px; }
</style>
