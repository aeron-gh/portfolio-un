<svelte:options css="injected" />

<script lang="ts">
  // The Date & Time page: cc-datetime-page.blp and .c. An administrator may change all of it without a password.
  import { formatClock, uses24h } from '../../system/clock';
  import { inUse } from '../../system/locale.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, updateSettings, wallNow } from '../../system/settings.svelte';
  import { cityOf, findZone, zoneLetters } from '../../system/zones';
  import ComboRow from '../adw/ComboRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import ToggleGroup from '../adw/ToggleGroup.svelte';
  import { timeZone } from '../host';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import TimeDialog from './TimeDialog.svelte';
  import ZoneDialog from './ZoneDialog.svelte';

  let { onback }: { onback: () => void } = $props();
  let dialog = $state<'time' | 'zone' | null>(null);
  const close = () => (dialog = null);

  let tick = $state(0);
  $effect(() => {
    const t = setInterval(() => tick++, 1000);
    return () => clearInterval(t);
  });
  const now = $derived((tick, wallNow()));
  const h24 = $derived(settings.clock24 ?? uses24h(inUse.tag));
  const long = $derived(`${now.getDate()} ${now.toLocaleDateString('en', { month: 'long' })} ${now.getFullYear()}, ${formatClock(now, h24, 'en').time}`);
  const zone = $derived((settings.timeZone, timeZone()));
  /** DEFAULT_TZ, for a zone that is no place, such as UTC. */
  const place = $derived(findZone(zone) ?? findZone('Europe/London')!);

  const DAYS = ['Locale Default', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  /** Network time puts a clock set by hand right again. */
  function setAutomatic(autoTime: boolean) {
    updatePrefs({ autoTime });
    if (autoTime) updateSettings({ timeShift: 0 });
  }
  /** A location gives the zone, and the browser knows the one the visitor is in. */
  function setAutoZone(autoZone: boolean) {
    updatePrefs({ autoZone });
    if (autoZone) updateSettings({ timeZone: null });
  }
  const setTime = (to: Date) => updateSettings({ timeShift: settings.timeShift + to.getTime() - now.getTime() });
</script>

{#snippet dialogs()}
  {#if dialog === 'time'}
    <TimeDialog {now} {h24} onset={setTime} onclose={close} />
  {:else if dialog === 'zone'}
    <ZoneDialog at={(tick, Date.now() + settings.timeShift)} clock24={settings.clock24} onpick={(timeZone) => (updateSettings({ timeZone }), close())} onclose={close} />
  {/if}
{/snippet}

<Panel title="Date & Time" from="System" {onback} {dialogs}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Automatic Date & Time" subtitle="Requires internet access" checked={prefs.autoTime} onchange={setAutomatic} />
      <ListRow title="Date & Time" value={long} disabled={prefs.autoTime} onactivate={() => (dialog = 'time')} />
    </div>
    <div class="adw-boxed-list">
      <SwitchRow title="Automatic Time Zone" subtitle="Requires location services enabled and internet access" checked={prefs.autoZone} onchange={setAutoZone} />
      <ListRow title="Time Zone" disabled={prefs.autoZone} value="{zoneLetters(zone, Date.now())} ({cityOf(place.id)}, {place.country})" onactivate={() => (dialog = 'zone')} />
    </div>
    <div class="adw-boxed-list">
      <div class="adw-row"><span class="titles">Time Format</span><ToggleGroup label="Time Format" labels={['24-hour', 'AM / PM']} selected={h24 ? 0 : 1} onselect={(i) => updateSettings({ clock24: i === 0 })} /></div>
      <ComboRow title="First Day of the Week" items={DAYS} bind:selected={() => prefs.weekStartDay, (weekStartDay) => updatePrefs({ weekStartDay })} />
    </div>
    <div class="adw-group">
      <div class="labels"><h2>Clock & Calendar</h2><p>Control how the time and date is shown in the top bar</p></div>
      <div class="adw-boxed-list">
        <SwitchRow title="Week Day" checked={settings.clockWeekday} onchange={(clockWeekday) => updateSettings({ clockWeekday })} />
        <SwitchRow title="Date" checked={settings.clockDate} onchange={(clockDate) => updateSettings({ clockDate })} />
        <SwitchRow title="Seconds" checked={settings.clockSeconds} onchange={(clockSeconds) => updateSettings({ clockSeconds })} />
        <SwitchRow title="Week Numbers" subtitle="Shown in the dropdown calendar" checked={prefs.weekNumbers} onchange={(weekNumbers) => updatePrefs({ weekNumbers })} />
      </div>
    </div>
  </PreferencesPage>
</Panel>

<style>
  .labels { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }
  h2 { margin: 0; font-size: 1em; font-weight: bold; }
  p { margin: 0; line-height: round(up, 140%, 1px); opacity: .55; } /* .body.dimmed */
</style>
