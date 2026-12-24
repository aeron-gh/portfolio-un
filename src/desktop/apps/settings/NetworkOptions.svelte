<svelte:options css="injected" />

<script lang="ts">
  // The settings of a saved network: net-connection-editor.c and its five pages.
  import { untrack } from 'svelte';
  import { layers } from '../../system/layers.svelte';
  import { close } from '../../wm/wm.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import CheckButton from '../adw/CheckButton.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import Entry from '../adw/Entry.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import type { AppProps } from '../registry';
  import { saved, type Connection } from './connection.svelte';
  import IpPage from './IpPage.svelte';
  import { CLONED, isHardwareAddress, isValidIp } from './network';
  import { isSecure, KINDS, type Kind } from './security';
  import SecurityFields from './SecurityFields.svelte';

  let { winId }: AppProps = $props();

  const PAGES = ['Details', 'Identity', 'IPv4', 'IPv6', 'Security'] as const;
  const MAC = 'A4:B1:C1:2D:5E:7F';
  const DETAILS = [
    ['Signal Strength', 'Excellent'], ['Link speed', '866 Mb/s (5.2 GHz)'], ['Security', 'WPA2'], ['IPv4 Address', '192.168.1.42'], ['IPv6 Address', 'fe80::5c1d:9e2a:7b44:d30f'],
    ['Hardware Address', MAC], ['Supported Frequencies', '2.4 GHz / 5 GHz'], ['Default Route', '192.168.1.1'], ['DNS', '192.168.1.1'],
  ];

  // The window works on a copy, which Apply puts in place.
  const c = $state(untrack(() => $state.snapshot(saved.home)) as Connection);
  let page = $state<(typeof PAGES)[number]>('Details');
  let forgetting = $state(false);
  let root = $state<HTMLElement>();
  const wrong = $derived(
    PAGES.findLast(
      (p) =>
        (p === 'Identity' && !(isHardwareAddress(c.bssid) && isHardwareAddress(c.mac) && (CLONED.includes(c.cloned) || isHardwareAddress(c.cloned)))) ||
        (p === 'IPv4' && !isValidIp(c.ip4, 4)) || (p === 'IPv6' && !isValidIp(c.ip6, 6)) || (p === 'Security' && !isSecure(c.security)),
    ),
  );

  function apply() {
    saved.home = $state.snapshot(c) as Connection;
    close(winId);
  }
  function forget(answer: string) {
    forgetting = false;
    if (answer !== 'forget') return;
    saved.home = null;
    close(winId);
  }
  /** gtk_notebook: the keyboard goes to the first entry of the page clicked, its text selected. */
  function show(to: typeof page) {
    page = to;
    queueMicrotask(() => {
      const first = root?.querySelector<HTMLElement>('.body input:not(:disabled), .body [data-takes-focus]');
      first?.focus();
      if (first instanceof HTMLInputElement && first.type === 'text') first.select();
    });
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !layers.open) close(winId);
  }
  function ontabkey(e: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    page = PAGES[Math.max(0, Math.min(PAGES.length - 1, PAGES.indexOf(page) + step))];
    root?.querySelector<HTMLElement>(`[data-tab="${page}"]`)?.focus();
  }
</script>

{#snippet start()}<!-- svelte-ignore a11y_autofocus --><button class="adw-button text" style:min-width="80px" autofocus onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" style:min-width="74px" disabled={!!wrong} title={wrong && `Invalid setting ${wrong}`} onclick={apply}>Apply</button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="editor" bind:this={root} {onkeydown} onmousedown={keepFocus}>
  <HeaderBar flat controls={false} {start} {end} />
  <div class="tabs" role="tablist" tabindex="-1" onkeydown={ontabkey}>
    {#each PAGES as p (p)}<button class="tab" role="tab" aria-selected={p === page} tabindex={p === page ? 0 : -1} data-tab={p} onclick={() => show(p)}>{p}</button>{/each}
  </div>
  <div class="body" role="tabpanel" aria-label={page}>
    {#if page === 'Details'}
      <div class="details">
        <dl>{#each DETAILS as [name, value] (name)}<dt>{name}</dt><dd>{value}</dd>{/each}</dl>
        <CheckButton checked={c.autoconnect} onchange={(on) => (c.autoconnect = on)}>Connect automatically</CheckButton>
        <CheckButton checked={c.allUsers} onchange={(on) => (c.allUsers = on)}>Make available to other users</CheckButton>
        <div class="metered">
          <CheckButton checked={c.metered} onchange={(on) => (c.metered = on)}>Metered connection: has data limits or can incur charges<small>Software updates and other large downloads will not be started automatically.</small></CheckButton>
        </div>
        <button class="adw-button pill destructive" onclick={() => (forgetting = true)}>Forget Connection…</button>
      </div>
    {:else if page === 'Identity'}
      <div class="identity">
        <span>SSID</span><Entry label="SSID" bind:value={c.ssid} />
        <span>BSSID</span><ComboBox entry label="BSSID" options={['00:23:F8:7E:12:BB']} wrong={!isHardwareAddress(c.bssid)} bind:value={c.bssid} />
        <span>MAC Address</span><ComboBox entry label="MAC Address" options={[`${MAC} (wlp0s20f3)`]} wrong={!isHardwareAddress(c.mac)} bind:value={c.mac} />
        <span>Cloned Address</span>
        <ComboBox
          entry label="Cloned Address" options={CLONED} wrong={!CLONED.includes(c.cloned) && !isHardwareAddress(c.cloned)} bind:value={c.cloned}
          title="The MAC address entered here will be used as hardware address for the network device this connection is activated on. This feature is known as MAC cloning or spoofing. Example: 00:11:22:33:44:55"
        />
      </div>
    {:else if page === 'Security'}
      <div class="security"><SecurityFields security={c.security} kinds={Object.keys(KINDS) as Kind[]} label="Security" /></div>
    {:else}
      {#key page}<IpPage family={page === 'IPv4' ? 4 : 6} ip={page === 'IPv4' ? c.ip4 : c.ip6} />{/key}
    {/if}
  </div>
</div>

{#if forgetting}
  <AlertDialog
    heading="Forget Connection?" body={`Saved details for “${c.ssid}” will be permanently lost. This includes passwords and any network changes.`}
    responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'forget', label: 'Forget', appearance: 'destructive' }]} onresponse={forget}
  />
{/if}

<style>
  .editor { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  /* notebook > header.top > tabs > tab */
  .tabs { flex: none; display: flex; gap: 8px; height: 37px; padding: 0 8px; box-shadow: inset 0 -1px color-mix(in srgb, currentColor 15%, transparent); }
  .tab { flex: none; height: 37px; min-width: 54px; padding: 3px 12px 4px; line-height: 30px; }
  .tab:hover { background: color-mix(in srgb, currentColor 7%, transparent); box-shadow: inset 0 -4px color-mix(in srgb, currentColor 15%, transparent); }
  .tab[aria-selected='true'] { box-shadow: inset 0 -4px var(--accent); }
  :global(:root[data-focus-ring]) .tab:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .body { flex: 1; min-height: 0; overflow: auto; background: var(--view-bg); }
  .details { display: flex; flex-direction: column; gap: 12px; min-height: 100%; padding: 24px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 12px; margin: 0 0 12px; line-height: 18px; }
  dt { text-align: right; opacity: .55; }
  dd { margin: 0; user-select: text; }
  .metered { margin-left: -1px; }
  .metered :global(.checkbutton) { min-height: 41px; }
  .metered :global(input) { margin-top: -1px; } /* GTK rounds the half pixel down */
  small { display: block; font-size: .8333em; line-height: 17px; opacity: .55; }
  .pill { align-self: center; margin-top: auto; }
  .identity { display: grid; grid-template-columns: max-content 1fr; align-items: center; gap: 10px 6px; padding: 12px 50px; }
  .identity > span:not(:global(.entry, .combo)) { text-align: right; }
  .security { padding: 12px 50px; --after-kinds: 4px; }
</style>
