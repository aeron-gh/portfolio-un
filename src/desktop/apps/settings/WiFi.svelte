<svelte:options css="injected" />

<script lang="ts">
  // The Wi-Fi page: cc-wifi-panel.blp, network-wifi.blp and cc-wifi-connection-row.blp.
  // A page can see no networks, so there is one: Home.
  import { onMount, type Component } from 'svelte';
  import { setRadio, type Radios } from '../../shell/quick-settings';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import Dialog from '../adw/Dialog.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import Spinner from '../adw/Spinner.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Toast from '../adw/Toast.svelte';
  import trash from '../files/icons/sym/user-trash-symbolic.svg?url';
  import { icon } from '../icons';
  import type { AppProps } from '../registry';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import gear from '../../shell/icons/org.gnome.Settings-symbolic.svg?url'; // Yaru's cog-wheel-symbolic is a link to it
  import wireless from '../../shell/icons/network-wireless-symbolic.svg?url';
  import lock from '../../shell/icons/network-wireless-encrypted-symbolic.svg?url';
  import qr from './art/home-qr.svg?url'; // WIFI:S:Home;T:WPA;P:welcome-to-ubuntu;;
  import qrIcon from './art/qr-code-symbolic.svg?url';
  import { connect, PASSWORD, saved } from './connection.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const NAME = 'Home';
  const w = useWindow();
  const set = (which: keyof Radios, on: boolean) => updateSettings(setRadio({ wifi: settings.wifi, bluetooth: settings.bluetooth, airplane: settings.airplane }, which, on));

  /** A window of its own, attached to this one. */
  async function openWindow(view: Promise<{ default: Component<AppProps> }>, title: string, width: number, height: number, minW = width, minH = height) {
    void launch('settings', undefined, { view: (await view).default, size: { w: width, h: height, minW, minH }, title, parent: w.win.id });
  }
  const openOptions = () => openWindow(import('./NetworkOptions.svelte'), NAME, 754, 654, 360, 294);
  const openHidden = () => openWindow(import('./HiddenNetwork.svelte'), 'Connect to Hidden Wi-Fi Network', 488, 296);
  const openHotspot = () => openWindow(import('./Hotspot.svelte'), 'Turn On Wi-Fi Hotspot?', 457, 391);

  let dialog = $state<'saved' | 'share' | null>(null);
  // The network is deleted once the toast that offers Undo is gone.
  let undo = $state(false);
  function forget() {
    if (undo) [undo, saved.home] = [false, null];
  }
  const closeDialog = () => (forget(), (dialog = null));

  // PERIODIC_WIFI_SCAN_TIMEOUT: a scan every 15 seconds, and it takes about three.
  let scanning = $state(true);
  onMount(() => {
    let end = setTimeout(() => (scanning = false), 3000);
    const every = setInterval(() => {
      scanning = true;
      end = setTimeout(() => (scanning = false), 3000);
    }, 15000);
    return () => (clearTimeout(end), clearInterval(every));
  });
</script>

{#snippet network(listed: boolean)}
  <div class="adw-row network" class:activatable={!listed}>
    <!-- ponytail: the Shell would ask for the password first -->
    <button class="whole" data-first aria-label={NAME} onclick={() => !saved.home && connect()}></button>
    <span class="signal"><span class="sym" style:--icon={`url(${icon('network-wireless-signal-excellent-symbolic')})`} title="Signal strength 92%"></span><span class="sym lock" style:--icon={`url(${lock})`} title="Secure network (WPA2)"></span></span>
    <span class="titles">{NAME}{#if saved.home}<span class="subtitle">Connected</span>{/if}</span>
    {#if saved.home}
      <button class="adw-button flat image" aria-label="Share Network" title="Share Network" onclick={() => (dialog = 'share')}><span class="sym" style:--icon={`url(${qrIcon})`}></span></button>
      <button class="adw-button flat image" aria-label="Network Options" title="Network Options" onclick={openOptions}><span class="sym" style:--icon={`url(${gear})`}></span></button>
    {/if}
    {#if listed}<button class="adw-button flat image" aria-label="Forget Network" title="Forget Network" onclick={() => (undo = true)}><span class="sym" style:--icon={`url(${trash})`}></span></button>{/if}
  </div>
{/snippet}

{#snippet dialogs()}
  {#if dialog === 'saved'}
    <Dialog title="Saved Wi-Fi Networks" width={500} height={600} onclose={closeDialog}>
      {#if undo || !saved.home}
        <StatusPage icon={wireless} title="No Saved Networks" description="Saved Wi-Fi networks will appear here" />
      {:else}
        <PreferencesPage><div class="adw-boxed-list">{@render network(true)}</div></PreferencesPage>
      {/if}
      {#if undo}<Toast title="Network deleted" button="Undo" onbutton={() => (undo = false)} ondismiss={forget} />{/if}
    </Dialog>
  {:else if dialog === 'share'}
    <Dialog title="Share Network" width={350} height={500} onclose={() => (dialog = null)}>
      <PreferencesPage>
        <div class="share"><!-- svelte-ignore a11y_no_noninteractive_tabindex --><img class="qr" src={qr} alt="QR Code" data-first tabindex="0" /><h2>Scan to Connect</h2></div>
        <div class="adw-boxed-list">
          <div class="adw-row property"><span class="titles"><span>Network Name</span><span class="subtitle">{NAME}</span></span></div>
          <div class="adw-row property"><span class="titles"><span>Password</span><span class="subtitle">{PASSWORD}</span></span></div>
        </div>
      </PreferencesPage>
    </Dialog>
  {/if}
{/snippet}

<Panel title="Wi-Fi" subtitle={!settings.wifi ? 'Unavailable' : saved.home ? 'Connected' : undefined} {dialogs}>
  <PreferencesPage fit={!settings.wifi}>
    <div class="adw-boxed-list">
      <SwitchRow title="Wi-Fi" checked={settings.wifi} onchange={(on) => set('wifi', on)} />
      <ListRow title="Saved Networks" onactivate={() => (dialog = 'saved')} />
      <ListRow title="Connect to Hidden Network…" disabled={!settings.wifi} onactivate={openHidden} />
      <ListRow title="Turn On Wi-Fi Hotspot…" disabled={!settings.wifi} onactivate={openHotspot} />
    </div>
    <div class="adw-boxed-list">
      <SwitchRow title="Airplane Mode" subtitle="Disables Wi-Fi, Bluetooth and mobile broadband" checked={settings.airplane} onchange={(on) => set('airplane', on)} />
    </div>
    {#if settings.wifi}
      <div class="visible">
        <div class="header"><h2 class="heading">Visible Networks</h2>{#if scanning}<Spinner />{/if}</div>
        <div class="adw-boxed-list">{@render network(false)}</div>
      </div>
    {:else if settings.airplane}
      <StatusPage icon={icon('airplane-mode-symbolic')} title="Airplane Mode On" description="Turn off to use Wi-Fi" />
    {:else}
      <StatusPage icon={icon('network-wireless-disabled-symbolic')} title="Wi-Fi Off" description="Turn on to use Wi-Fi" />
    {/if}
  </PreferencesPage>
</Panel>

<style>
  .visible { min-height: 170px; } /* the list asks for 140px */
  .header { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; }
  .heading { margin: 0; font-size: 1em; line-height: 18px; font-weight: bold; }
  .network { position: relative; }
  .network > .adw-button { position: relative; }
  /* The row is a button of its own, under its buttons. */
  .whole { position: absolute; inset: 0; border-radius: inherit; }
  .activatable .whole:active { background: color-mix(in srgb, currentColor 5%, transparent); }
  :global(:root[data-focus-ring]) .whole:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
  .signal { flex: none; display: flex; align-items: end; margin-right: 6px; } /* 12px, with the row's gap */
  .lock { width: 8px; height: 8px; }
  .share { display: flex; flex-direction: column; align-items: center; gap: 24px; }
  /* .card.qr-image (wifi-panel.css): it takes the height the dialog has left. */
  .qr {
    box-sizing: border-box; width: 217px; height: 217px; margin-right: 1px; padding: 12px; border-radius: 12px; background: #fff;
    box-shadow: 0 0 0 1px rgb(0 0 6 / 3%), 0 1px 3px 1px rgb(0 0 6 / 7%), 0 2px 6px 2px rgb(0 0 6 / 3%);
  }
  .qr:focus { outline: none; }
  :global(:root[data-focus-ring]) .qr:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  .share h2 { margin: 0; font-size: 181%; font-weight: 800; text-align: center; }
</style>
