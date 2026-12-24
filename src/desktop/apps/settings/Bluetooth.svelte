<svelte:options css="injected" />

<script lang="ts">
  // The Bluetooth page: cc-bluetooth-panel.blp and .c, and gnome-bluetooth's settings widget.
  import { setRadio, type Radios } from '../../shell/quick-settings';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import { HOME } from '../../fs/vfs';
  import { launch } from '../../wm/wm.svelte';
  import Spinner from '../adw/Spinner.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import Switch from '../adw/Switch.svelte';
  import { icon } from '../icons';
  import { deviceName } from '../host';
  import active from '../../shell/icons/bluetooth-active-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const set = (which: keyof Radios, on: boolean) => updateSettings(setRadio({ wifi: settings.wifi, bluetooth: settings.bluetooth, airplane: settings.airplane }, which, on));
</script>

{#snippet enable()}
  <button class="enable" role="switch" aria-checked={settings.bluetooth} aria-label="Enable" disabled={settings.airplane} onclick={() => set('bluetooth', !settings.bluetooth)}>
    <Switch checked={settings.bluetooth} />
  </button>
{/snippet}
{#snippet visible()}
  Visible as “{deviceName()}” and available for Bluetooth file transfers. Transferred files are placed in the
  <button class="link" onclick={() => void launch('files', { path: `${HOME}/Downloads` })}>Downloads</button> folder.
{/snippet}

<Panel title="Bluetooth" end={enable}>
  {#if settings.airplane}
    <StatusPage icon={icon('airplane-mode-symbolic')} title="Airplane Mode is On" description="Bluetooth is disabled when airplane mode is on">
      <button class="adw-button pill suggested" onclick={() => set('airplane', false)}>Turn Off Airplane Mode</button>
    </StatusPage>
  {:else if !settings.bluetooth}
    <StatusPage icon={active} title="Bluetooth Turned Off" description="Turn on to connect devices and receive file transfers" />
  {:else}
    <PreferencesPage description={visible}>
      <div class="adw-group">
        <div class="header"><h2 class="heading">Devices</h2><Spinner /></div>
        <!-- For ever: a page has no radio to find devices with. -->
        <div class="adw-boxed-list"><div class="adw-row searching">Searching for devices…</div></div>
      </div>
    </PreferencesPage>
  {/if}
</Panel>

<style>
  .enable { display: grid; border-radius: 99px; }
  .enable:disabled { opacity: .5; }
  :global(:root[data-focus-ring]) .enable:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  .link { display: inline; color: var(--adw-link); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  .header { display: flex; align-items: center; min-height: 34px; }
  .heading { flex: 1; margin: 0; font-size: 1em; line-height: 18px; font-weight: bold; }
  .searching { justify-content: center; color: color-mix(in srgb, currentColor 55%, transparent); }
</style>
