<svelte:options css="injected" />

<script lang="ts">
  // The Network page: cc-network-panel.blp. A page sees no cable, so the "Wired" group is empty, as without one.
  import type { Component } from 'svelte';
  import { prefs } from '../../system/prefs.svelte';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import Switch from '../adw/Switch.svelte';
  import type { AppProps } from '../registry';
  import gear from '../../shell/icons/org.gnome.Settings-symbolic.svg?url'; // Yaru's cog-wheel-symbolic is a link to it
  import proxyIcon from './art/org.gnome.Settings-network-proxy-symbolic.svg?url';
  import plus from './icons/list-add-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import Proxy from './Proxy.svelte';
  import { proxyText } from './proxy';
  import type { Vpn } from './vpn';
  import { vpns } from './vpn.svelte';

  const w = useWindow();
  let proxy = $state(false);
  let manual = $state(prefs.proxyMode === 'manual');

  function flip(vpn: Vpn) {
    vpn.on = !vpn.on;
    if (vpn.on) vpn.used = true;
  }
  /** A window of its own, attached to this one. */
  async function openVpn(title: string, vpn?: string) {
    const view = (await import('./VpnEditor.svelte')).default as Component<AppProps>;
    void launch('settings', { vpn }, { view, size: { w: 550, h: 294, minW: 550, minH: 294 }, title, parent: w.win.id });
  }
</script>

<Panel title="Network" covered={proxy}>
  <PreferencesPage>
    <div></div>
    <div class="adw-group">
      <div class="header">
        <h2 class="heading">VPN</h2>
        <button class="adw-button flat image" aria-label="Add VPN" title="Add VPN" onclick={() => openVpn('Add VPN')}><span class="sym" style:--icon={`url(${plus})`}></span></button>
      </div>
      <div class="adw-boxed-list" role="group" aria-label="VPN">
        {#each vpns as vpn (vpn.id)}
          <div class="adw-row vpn">
            <button class="whole" role="switch" aria-checked={vpn.on} aria-label={vpn.name} onclick={() => flip(vpn)}></button>
            <span class="titles">{vpn.name}</span>
            <Switch checked={vpn.on} />
            <button class="adw-button flat image" aria-label="VPN Options" title="VPN Options" onclick={() => openVpn(vpn.name, vpn.id)}><span class="sym" style:--icon={`url(${gear})`}></span></button>
          </div>
        {:else}
          <p>Not set up</p>
        {/each}
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading">Proxy</h2>
      <div class="adw-boxed-list">
        <ListRow title="Proxy" value={proxyText(prefs.proxyMode)} onactivate={() => (proxy = true)}>
          {#snippet prefix()}<span class="sym" style:--icon={`url(${proxyIcon})`}></span>{/snippet}
        </ListRow>
      </div>
    </div>
  </PreferencesPage>
</Panel>

{#if proxy}<Proxy bind:manual onback={() => (proxy = false)} />{/if}

<style>
  .header { display: flex; align-items: center; justify-content: space-between; min-height: 34px; }
  .header .heading { margin: 0; font-size: 1em; font-weight: bold; }
  p { margin: 0; padding: 18px; line-height: 18px; text-align: center; opacity: .55; } /* .dim-label.cc-placeholder-row */
  .vpn { position: relative; }
  .vpn > .adw-button { position: relative; }
  /* The row is a button of its own, under its buttons. */
  .whole { position: absolute; inset: 0; border-radius: inherit; }
  :global(:root[data-focus-ring]) .whole:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
</style>
