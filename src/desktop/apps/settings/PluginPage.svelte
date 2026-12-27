<svelte:options css="injected" />

<script lang="ts">
  // The Identity page: vpn-page.blp, then the form of the plugin (nm-openvpn or nm-pptp).
  import { launch } from '../../wm/wm.svelte';
  import CheckButton from '../adw/CheckButton.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import Entry from '../adw/Entry.svelte';
  import cog from './art/preferences-system-symbolic.svg?url';
  import FileButton from './FileButton.svelte';
  import OpenVpnAdvanced from './OpenVpnAdvanced.svelte';
  import { areGateways, DIRECTIONS } from './openvpn';
  import PptpAdvanced from './PptpAdvanced.svelte';
  import SecretEntry from './SecretEntry.svelte';
  import type { Values } from './security';
  import type { Vpn } from './vpn';

  let { winId, vpn }: { winId: string; vpn: Vpn } = $props();
  const v = $derived(vpn.values);

  const TYPES = ['Certificates (TLS)', 'Password', 'Password with Certificates (TLS)', 'Static Key'];
  const type = $derived(v.type ?? TYPES[0]);
  const USER = 'Username passed to OpenVPN when prompted for it. If omitted, use the name of the system user that activates the connection.\nconfig: auth-user-pass';
  const DIRECTION = 'Direction for Static Key encryption mode (non-TLS).\nIf key direction is used, it must be the opposite of that used on the VPN peer. For example, if the peer uses “1”, this connection must use “0”. If you are unsure what value to use, contact your system administrator.\nconfig: static <file> [direction]';

  function advanced() {
    const args = { values: $state.snapshot(v), isStatic: type === 'Static Key', onapply: (to: Values) => (vpn.values = to) };
    if (vpn.kind === 'pptp') void launch('settings', args, { view: PptpAdvanced, size: { w: 369, h: 608, minW: 369, minH: 608 }, title: 'PPTP Advanced Options', parent: winId });
    else void launch('settings', args, { view: OpenVpnAdvanced, size: { w: 740, h: 743, minW: 740, minH: 743 }, title: 'OpenVPN Advanced Options', parent: winId });
  }
</script>

{#snippet text(id: string, label: string, title?: string)}
  <span class="name">{label}</span><Entry {label} {title} bind:value={() => v[id] ?? '', (to) => (v[id] = to)} />
{/snippet}
{#snippet file(label: string, off = false)}<span class="name" class:off>{label}</span><FileButton {label} disabled={off} />{/snippet}
{#snippet certificates()}
  {@render file('CA certificate')}
  {@render file('User certificate')}
  {@render file('User private key', true)}
  <span class="name off">User key password</span><SecretEntry values={v} id="key-password" label="User key password" first="user" optional disabled />
  <span></span><CheckButton checked={v.show === 'on'} onchange={(on) => (v.show = on ? 'on' : 'off')}>Show passwords</CheckButton>
{/snippet}
{#snippet login()}
  {@render text('user', 'User name', USER)}
  <span class="name">Password</span><SecretEntry values={v} id="password" label="Password" first="user" optional title={'Password passed to OpenVPN when prompted for it.\nconfig: auth-user-pass'} />
{/snippet}

<div class="page">
  <div class="top"><span>Name</span><Entry label="Name" bind:value={vpn.name} /></div>
  {#if vpn.kind === 'pptp'}
    <div class="pptp">
      <h2>General</h2>
      {@render text('gateway', 'Gateway', 'PPTP server IP or name.\nconfig: the first parameter of pptp')}
      <h2>Optional</h2>
      {@render text('user', 'User name', 'Set the name used for authenticating the local system to the peer to <name>.\nconfig: user <name>')}
      <span class="name">Password</span><SecretEntry values={v} id="password" label="Password" hidden={v.show !== 'on'} first="ask" optional title="Password passed to PPTP when prompted for it." />
      <span></span><CheckButton checked={v.show === 'on'} onchange={(on) => (v.show = on ? 'on' : 'off')}>Show password</CheckButton>
      {@render text('domain', 'NT Domain', 'Append the domain name <domain> to the local host name for authentication purposes.\nconfig: domain <domain>')}
    </div>
  {:else}
    <div class="openvpn general">
      <h2>General</h2>
      <span class="name">Gateway</span>
      <Entry
        label="Gateway" state={areGateways(v.gateway ?? '') ? undefined : 'error'} marked={false} bind:value={() => v.gateway ?? '', (to) => (v.gateway = to)}
        title={'Remote gateway(s), with optional port and protocol (e.g. ovpn.corp.com:1234:tcp). You can specify multiple hosts for redundancy (use commas or spaces as delimiters).\nconfig: remote'}
      />
    </div>
    <div class="openvpn">
      <h2>Authentication</h2>
      <span class="name">Type</span><ComboBox label="Type" title="Select an authentication mode." options={TYPES} bind:value={() => type, (to) => (v.type = to)} />
    </div>
    <!-- as high as its longest kind -->
    <div class="kind">
      {#if type === 'Static Key'}
        <div class="openvpn key">
          {@render file('Static Key')}
          <span class="name">Key Direction</span><ComboBox label="Key Direction" title={DIRECTION} options={DIRECTIONS} bind:value={() => v['key-direction'] ?? DIRECTIONS[0], (to) => (v['key-direction'] = to)} />
          {@render text('remote', 'Remote IP Address', 'IP address of the remote VPN endpoint.\nconfig: ifconfig <l> <rn>')}
          {@render text('local', 'Local IP Address', 'IP address of the local VPN endpoint.\nconfig: ifconfig <l> <rn>')}
        </div>
      {:else if type === 'Password'}
        <div class="openvpn">{@render login()}{@render file('CA certificate')}</div>
      {:else if type === TYPES[2]}
        <div class="openvpn both">{@render login()}{@render certificates()}</div>
      {:else}
        <div class="openvpn">{@render certificates()}</div>
      {/if}
    </div>
  {/if}
  <button class="adw-button advanced" onclick={advanced}><span class="sym" style:--icon={`url(${cog})`}></span>Advanced…</button>
</div>

<style>
  .page { display: flex; flex-direction: column; min-height: 100%; padding: 12px 50px; }
  .top { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; }
  .top > :global(.entry) { flex: 1; }
  h2 { grid-column: 1 / -1; margin: 0; font-size: 1em; font-weight: bold; line-height: 18px; }
  .name { align-self: center; text-align: right; white-space: nowrap; }
  .off { opacity: .5; }
  .pptp { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px; }
  .pptp h2 { margin-bottom: 6px; }
  .pptp h2:not(:first-child) { margin-top: 12px; }
  .openvpn { display: grid; grid-template-columns: 167px minmax(0, 1fr); gap: 6px; }
  .general { flex: 1 0 auto; align-content: start; margin-bottom: 16px; }
  .kind { min-height: 268px; margin-top: 6px; }
  .key { padding: 12px; }
  .key .name, .both .name:nth-child(-n + 3) { text-align: left; }
  .advanced { align-self: flex-end; display: flex; gap: 6px; margin-top: 16px; padding: 5px 10px; }
  .pptp + .advanced { margin-top: auto; }
</style>
