<svelte:options css="injected" />

<script lang="ts">
  // Network > Proxy: cc-net-proxy-page.blp and .c. The switch counts at once, the rest waits for Save.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { hostList, isOn } from './proxy';

  let { manual = $bindable(), onback }: {
    /** The kind chosen, also while the proxy is off. */
    manual: boolean;
    onback: () => void;
  } = $props();

  const SERVERS = [['HTTP Proxy', 'httpHost', 'httpPort'], ['HTTPS Proxy', 'httpsHost', 'httpsPort'], ['FTP Proxy', 'ftpHost', 'ftpPort'], ['SOCKS Host', 'socksHost', 'socksPort']] as const;
  const saved = () => ({
    proxyUrl: prefs.proxyUrl, ignoreHosts: prefs.ignoreHosts,
    httpHost: prefs.httpHost, httpsHost: prefs.httpsHost, ftpHost: prefs.ftpHost, socksHost: prefs.socksHost,
    httpPort: prefs.httpPort, httpsPort: prefs.httpsPort, ftpPort: prefs.ftpPort, socksPort: prefs.socksPort,
  });
  let typed = $state(saved());
  // GSettings' has-unapplied: any change counts, also one that is taken back by hand.
  let modified = $state(false);
  const on = $derived(isOn(prefs.proxyMode));
  const mode = () => (manual ? 'manual' : 'auto');

  function set<K extends keyof typeof typed>(key: K, value: (typeof typed)[K]) {
    if (typed[key] === value) return;
    typed[key] = value;
    modified = true;
  }
  function save() {
    updatePrefs({ ...$state.snapshot(typed), ignoreHosts: hostList(typed.ignoreHosts), ...(on && { proxyMode: mode() }) });
    modified = false;
  }
  /** cc_net_proxy_page_set_enabled: it saves everything typed as well. */
  function flip(to: boolean) {
    updatePrefs({ proxyMode: to ? mode() : 'none' });
    save();
  }
  function cancel() {
    typed = saved();
    manual = prefs.proxyMode === 'manual';
    modified = false;
  }
</script>

{#snippet cancelButton()}<button class="adw-button text" onclick={cancel}>Cancel</button>{/snippet}
{#snippet saveButton()}<button class="adw-button text suggested" onclick={save}>Save</button>{/snippet}

<Panel title="Proxy" from="Network" start={modified ? cancelButton : undefined} end={modified ? saveButton : undefined} onback={() => !modified && onback()}>
  <PreferencesPage>
    <div class="adw-boxed-list"><SwitchRow title="Network Proxy" checked={on} onchange={flip} /></div>
    <div class="adw-boxed-list">
      <ComboRow title="Configuration" items={['Automatic', 'Manual']} disabled={!on} bind:selected={() => Number(manual), (i) => {
        if (manual !== !!i) [manual, modified] = [!!i, true];
      }} />
    </div>
    {#if manual}
      {#each SERVERS as [name, host, port] (name)}
        <div class="adw-group">
          <h2 class="heading" class:off={!on}>{name}</h2>
          <div class="adw-boxed-list">
            <EntryRow joined title="URL" disabled={!on} bind:value={() => typed[host], (text) => set(host, text)} />
            <div class="adw-row" aria-disabled={!on}>
              <span class="titles">Port</span>
              <SpinButton row label="{name} Port" min={0} max={65535} value={typed[port]} text={String(typed[port])} disabled={!on} onchange={(n) => set(port, n)} />
            </div>
          </div>
        </div>
      {/each}
      <EntryRow title="Ignored Hosts" disabled={!on} bind:value={() => typed.ignoreHosts, (text) => set('ignoreHosts', text)} />
    {:else}
      <div>
        <EntryRow title="Configuration URL" disabled={!on} bind:value={() => typed.proxyUrl, (text) => set('proxyUrl', text)} />
        {#if !typed.proxyUrl}<p class:off={!on}>Web Proxy Autodiscovery is used when a Configuration URL is not provided. This is not recommended for untrusted public networks.</p>{/if}
      </div>
    {/if}
  </PreferencesPage>
</Panel>

<style>
  .heading.off { opacity: .5; }
  p { margin: 12px 0 0; line-height: 17.67px; opacity: .55; } /* .dim-label */
  p.off { opacity: .275; } /* dim, and the page is off */
</style>
