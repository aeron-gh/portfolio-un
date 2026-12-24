<svelte:options css="injected" />

<script lang="ts">
  // The Power page on a laptop: cc-power-panel.blp and .c, cc-battery-row.blp, power.css.
  import { devices } from '../../system/devices.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import type { PowerMode } from '../../system/settings';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import { PROFILES } from '../../shell/quick-settings';
  import ComboRow from '../adw/ComboRow.svelte';
  import LevelBar from '../adw/LevelBar.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import ViewSwitcher, { type View } from '../adw/ViewSwitcher.svelte';
  import { icon } from '../icons';
  import savingIcon from './art/power-saving-symbolic.svg?url';
  import powerIcon from './icons/org.gnome.Settings-power-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { batteryDetails, duration } from './texts';

  const VIEWS: View[] = [{ id: 'general', title: 'General', icon: powerIcon }, { id: 'saving', title: 'Power Saving', icon: savingIcon }];
  const USAGE: Record<PowerMode, string> = { performance: 'High', balanced: 'Standard', 'power-saver': 'Reduced' };
  // ponytail: no Hibernate, which Ubuntu offers only after swap is set up for it.
  const BUTTON = [['suspend', 'Suspend'], ['interactive', 'Power Off'], ['nothing', 'Nothing']];
  const BLANK = [60, 120, 180, 240, 300, 480, 600, 720, 900];
  const SUSPEND = [900, 1200, 1500, 1800, 2700, 3600, 4800, 5400, 6000, 7200];

  let view = $state('general');
  let width = $state(1000);
  const narrow = $derived(width <= 450); // Adw.Breakpoint
  const level = $derived(devices.battery ? Math.round(devices.battery.level * 100) : 100);
  const colour = $derived(level <= 3 ? 'destructive' : level <= 10 ? 'warning' : 'success');
  // The browser says how long the battery lasts; Infinity when it cannot tell.
  type Battery = EventTarget & { charging: boolean; chargingTime: number; dischargingTime: number };
  let seconds = $state(Infinity);
  $effect(() => {
    const stop = new AbortController();
    (navigator as Navigator & { getBattery?: () => Promise<Battery> }).getBattery?.().then((b) => {
      const read = () => (seconds = b.charging ? b.chargingTime : b.dischargingTime);
      read();
      for (const e of ['charging', 'chargingtime', 'dischargingtime']) b.addEventListener(`${e}change`, read, { signal: stop.signal });
    }, () => {});
    return () => stop.abort();
  });
  const setMode = (id: PowerMode) => updateSettings({ powerMode: id, ...(id !== 'balanced' && { lastPowerMode: id }) });
</script>

{#snippet switcher()}<ViewSwitcher views={VIEWS} bind:selected={view} />{/snippet}
{#snippet delay(options: number[], value: number, set: (seconds: number) => void, on: boolean)}
  <ComboRow title="Delay" items={options.map(duration)} disabled={!on} bind:selected={() => Math.max(0, options.indexOf(value)), (i) => set(options[i])} />
{/snippet}

<Panel title="Power" header={narrow ? undefined : switcher} bind:width>
  <div class="view" hidden={view !== 'general'}>
    <PreferencesPage>
      <div class="adw-group">
        <h2 class="heading">Battery Level</h2>
        <div class="adw-boxed-list">
          <div class="adw-row battery">
            <LevelBar label="Battery Level" value={level / 100} colour={`var(--adw-${colour})`} />
            <span>{batteryDetails(devices.battery, seconds)}</span><span>{level} %</span>
          </div>
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">Power Mode</h2>
        <div class="adw-boxed-list" role="radiogroup" aria-label="Power Mode">
          {#each PROFILES as p (p.id)}
            <RadioRow title={p.name} subtitle={`${USAGE[p.id]} performance and power usage`} checked={settings.powerMode === p.id} onselect={() => setMode(p.id)} />
          {/each}
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">General</h2>
        <div class="adw-boxed-list">
          <ComboRow title="Power Button Behavior" items={BUTTON.map(([, name]) => name)} bind:selected={() => Math.max(0, BUTTON.findIndex(([id]) => id === prefs.powerButton)), (i) => updatePrefs({ powerButton: BUTTON[i][0] })} />
          <SwitchRow title="Show Battery Percentage" subtitle="Show exact charge level in the top bar" checked={settings.batteryPercentage} onchange={(batteryPercentage) => updateSettings({ batteryPercentage })} />
        </div>
      </div>
    </PreferencesPage>
  </div>
  <div class="view" hidden={view !== 'saving'}>
    <PreferencesPage>
      <div class="adw-group">
        <div class="adw-boxed-list">
          <SwitchRow title="Dim Screen" subtitle="Reduce screen brightness when the device is inactive" checked={prefs.dimScreen} onchange={(dimScreen) => updatePrefs({ dimScreen })} />
          <SwitchRow title="Automatic Power Saver" subtitle="Turn on power saver mode when battery power is low" checked={prefs.saverWhenLow} onchange={(saverWhenLow) => updatePrefs({ saverWhenLow })} />
        </div>
      </div>
      <div class="adw-group">
        <div class="adw-boxed-list">
          <SwitchRow title="Automatic Screen Blank" subtitle="Turn the screen off after a period of inactivity" checked={prefs.blank} onchange={(blank) => updatePrefs({ blank })} />
          {@render delay(BLANK, prefs.blankDelay, (blankDelay) => updatePrefs({ blankDelay }), prefs.blank)}
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">Automatic Suspend</h2>
        <div class="adw-boxed-list">
          <SwitchRow title="On Battery Power" checked={prefs.suspendOnBattery} onchange={(suspendOnBattery) => updatePrefs({ suspendOnBattery })} />
          {@render delay(SUSPEND, prefs.suspendOnBatteryDelay, (suspendOnBatteryDelay) => updatePrefs({ suspendOnBatteryDelay }), prefs.suspendOnBattery)}
        </div>
      </div>
      <div class="adw-group">
        <div class="adw-boxed-list">
          <SwitchRow title="When Plugged In" checked={prefs.suspendOnAc} onchange={(suspendOnAc) => updatePrefs({ suspendOnAc })} />
          {@render delay(SUSPEND, prefs.suspendOnAcDelay, (suspendOnAcDelay) => updatePrefs({ suspendOnAcDelay }), prefs.suspendOnAc)}
        </div>
      </div>
      {#if !prefs.suspendOnBattery || !prefs.suspendOnAc}
        <div class="adw-group">
          <div class="adw-boxed-list">
            <div class="adw-row notice">
              <span class="sym" style:--icon={`url(${icon('info-outline-symbolic')})`}></span>
              <span class="titles">Disabling automatic suspend will result in higher power consumption. It is recommended to keep automatic suspend enabled.</span>
            </div>
          </div>
        </div>
      {/if}
    </PreferencesPage>
  </div>
  {#if narrow}<div class="bar"><ViewSwitcher views={VIEWS} bind:selected={view} narrow /></div>{/if}
</Panel>

<style>
  .view { display: flex; flex: 1; flex-direction: column; min-height: 0; }
  .view[hidden] { display: none; }
  /* list > row's 2px, then the row's own margins: 16px above, 12px beside, 14px below. */
  .battery { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px 0; padding: 18px 14px 16px; min-height: 0; line-height: 18px; }
  .battery > :global(.levelbar) { grid-column: 1 / -1; }
  .notice { gap: 12px; padding-block: 8px; line-height: 18px; }
  .notice .sym { width: 24px; height: 24px; }
  .bar { flex: none; display: grid; justify-content: center; padding: 6px 10px; }
</style>
