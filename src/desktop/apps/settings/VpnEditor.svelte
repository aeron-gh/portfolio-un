<svelte:options css="injected" />

<script lang="ts">
  // Add VPN, and the settings of a saved one: net-connection-editor.c.
  import { tick, untrack } from 'svelte';
  import { choose } from '../../shell/file-chooser';
  import { close } from '../../wm/wm.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import CheckButton from '../adw/CheckButton.svelte';
  import Toast from '../adw/Toast.svelte';
  import type { AppProps } from '../registry';
  import ConnectionEditor from './ConnectionEditor.svelte';
  import IpPage from './IpPage.svelte';
  import PluginPage from './PluginPage.svelte';
  import { importError, newVpn, nextName, wrongPage, type Vpn, type VpnKind } from './vpn';
  import { newId, vpns } from './vpn.svelte';
  import WireGuardPage from './WireGuardPage.svelte';

  let { winId, args }: AppProps = $props();
  const id = untrack(() => (args as { vpn?: string } | undefined)?.vpn);
  const old = vpns.find((v) => v.id === id);

  const KINDS: [VpnKind, string, string][] = [
    ['openvpn', 'OpenVPN', 'Compatible with the OpenVPN server.'],
    ['pptp', 'Point-to-Point Tunneling Protocol (PPTP)', 'Compatible with Microsoft and other PPTP VPN servers.'],
    ['wireguard', 'WireGuard', 'Free and open-source VPN solution designed for ease of use, high speed performance and low attack surface.'],
  ];
  // The window works on a copy, which Add or Apply puts in place.
  let c = $state<Vpn | null>(old ? ($state.snapshot(old) as Vpn) : null);
  let page = $state('Details');
  let refused = $state('');
  let toast = $state(false);
  let removing = $state(false);
  let frame = $state<HTMLElement>();

  const form = $derived(c?.kind === 'wireguard' ? 'WireGuard' : 'Identity');
  async function pick(kind: VpnKind) {
    c = newVpn(newId(), nextName(vpns.map((v) => v.name)), kind);
    await tick();
    frame?.querySelector<HTMLElement>('.tab')?.focus(); // the notebook takes the focus of the row that is gone
  }
  /** ponytail: no file here is a VPN's, so each is refused as the real window does. */
  async function importFile() {
    const answer = await choose(winId, { mode: 'open-file', title: 'Select file to import' });
    if (answer) [refused, toast] = [answer.paths[0].split('/').pop()!, true];
  }
  function save() {
    const made = $state.snapshot(c) as Vpn;
    if (old) Object.assign(old, made, { on: old.on, used: old.used });
    else vpns.push(made);
    close(winId);
  }
  function remove(answer: string) {
    removing = false;
    if (answer !== 'forget' || !old) return;
    vpns.splice(vpns.indexOf(old), 1);
    close(winId);
  }
</script>

<div class="frame" bind:this={frame}>
  <ConnectionEditor {winId} pages={c ? ['Details', form, 'IPv4', 'IPv6'] : []} bind:page action={old ? 'Apply' : 'Add'} wrong={c ? wrongPage(c) : undefined} onapply={save}>
    {#if !c}
      <div class="list">
        <div class="adw-boxed-list">
          {#each KINDS as [kind, name, text] (kind)}
            <button class="adw-row activatable" onclick={() => pick(kind)}><span class="titles">{name}<span class="subtitle"><small>{text}</small></span></span></button>
          {/each}
          <button class="adw-row activatable" onclick={importFile}><span class="titles">Import from file…</span></button>
        </div>
      </div>
    {:else if page === 'Details'}
      <div class="details">
        {#if old}<dl><dt>Last used</dt><dd>{old.used ? 'Today' : 'Never'}</dd></dl>{/if}
        <CheckButton checked={c.allUsers} onchange={(on) => (c!.allUsers = on)}>Make available to other users</CheckButton>
        {#if old}<button class="adw-button pill destructive" onclick={() => (removing = true)}>Remove VPN…</button>{/if}
      </div>
    {:else if page === 'WireGuard'}
      <WireGuardPage vpn={c} />
    {:else if page === 'Identity'}
      <PluginPage {winId} vpn={c} />
    {:else}
      {#key page}<IpPage family={page === 'IPv4' ? 4 : 6} ip={page === 'IPv4' ? c.ip4 : c.ip6} />{/key}
    {/if}
  </ConnectionEditor>
  {#if toast}<Toast title="Invalid VPN configuration file" ondismiss={() => (toast = false)} />{/if}
</div>

{#if refused}
  <AlertDialog
    heading="Cannot Import VPN Connection"
    body={`The file “${refused}” could not be read or does not contain recognized VPN connection information\n\nError: ${importError(refused)}.`}
    responses={[{ id: 'ok', label: 'OK' }]} onresponse={() => (refused = '')}
  />
{:else if removing && c}
  <AlertDialog
    heading="Forget Connection?" body={`Saved details for “${c.name}” will be permanently lost. This includes passwords and any network changes.`}
    responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'forget', label: 'Forget', appearance: 'destructive' }]} onresponse={remove}
  />
{/if}

<style>
  .frame { position: relative; flex: 1; display: flex; min-height: 0; }
  .list { padding: 12px; }
  small { font-size: .8333em; } /* <span size="smaller"> */
  .details { display: flex; flex-direction: column; gap: 12px; min-height: 100%; padding: 24px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 12px; margin: 0 0 12px; line-height: 18px; }
  dt { text-align: right; opacity: .55; }
  dd { margin: 0; }
  .pill { align-self: center; margin-top: auto; }
</style>
