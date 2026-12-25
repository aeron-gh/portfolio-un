<svelte:options css="injected" />

<script lang="ts">
  // The IPv4 and IPv6 pages of a network's settings: ip4-page.blp, ip6-page.blp and ce-page-ip4.c.
  import CheckButton from '../adw/CheckButton.svelte';
  import Entry from '../adw/Entry.svelte';
  import Switch from '../adw/Switch.svelte';
  import trash from '../files/icons/sym/user-trash-symbolic.svg?url';
  import warning from './art/dialog-warning-symbolic.svg?url';
  import { enabled, withEmptyRow, wrongDns, wrongFields, type Family, type IpMethod, type IpSettings } from './network';

  let { family, ip }: { family: Family; ip: IpSettings } = $props();

  const METHODS: Record<Family, [IpMethod, string][]> = {
    4: [['automatic', 'Automatic (DHCP)'], ['local', 'Link-Local Only'], ['manual', 'Manual'], ['disabled', 'Disable'], ['shared', 'Shared to other computers']],
    6: [['automatic', 'Automatic'], ['dhcp', 'Automatic, DHCP only'], ['local', 'Link-Local Only'], ['manual', 'Manual'], ['disabled', 'Disable'], ['shared', 'Shared to other devices']],
  };
  const on = $derived(enabled(ip.method));
  const mask = $derived(family === 4 ? 'Netmask' : 'Prefix');
  const early = $derived(ip.dns !== '' && ip.autoDns && ip.method === 'automatic');

  /** GTK keeps 22px for an icon once a field had one: from its first change on, and IPv6 prefixes from the start. */
  const widen = (column: number, text: string) =>
    (family === 6 && column === 1) || (text !== '' && column < 3) ? 22 : family === 6 && column === 3 ? -22 : 0;

  function edit(list: 'addresses' | 'routes', row: number, column: number, text: string) {
    ip[list][row][column] = text;
    ip[list] = withEmptyRow(ip[list], family);
  }
</script>

{#snippet automatic(name: string, checked: boolean, off: boolean, onflip: () => void)}
  <span class="auto" class:off>Automatic</span>
  <button class="switch-button" class:off role="switch" aria-checked={checked} aria-label="Automatic {name}" disabled={off} onclick={onflip}><Switch {checked} /></button>
{/snippet}

{#snippet table(list: 'addresses' | 'routes', columns: string[], off: boolean)}
  <div>
    <div class="row names" class:off aria-hidden="true">{#each columns as c, k (c)}<span style:flex-basis="{100 + widen(k, '')}px">{c}</span>{/each}<i></i></div>
    {#each ip[list] as row, i (i)}
      {@const wrong = off ? [] : wrongFields(row, family)}
      <div class="row">
        {#each columns as c, k (c)}
          <Entry label={c} basis={100 + widen(k, row[k])} disabled={off || (list === 'addresses' && k === 2 && i > 0)} state={wrong.includes(k) ? 'error' : undefined} bind:value={() => row[k], (text) => edit(list, i, k, text)} />
        {/each}
        <button class="adw-button image" aria-label={list === 'routes' ? 'Delete Route' : 'Delete Address'} title={list === 'routes' ? 'Delete Route' : 'Delete Address'}
          disabled={off || i === ip[list].length - 1} onclick={() => (ip[list] = ip[list].filter((_, n) => n !== i))}><span class="sym" style:--icon={`url(${trash})`}></span></button>
      </div>
    {/each}
  </div>
{/snippet}

<div class="page" style:min-width="{family === 4 ? 578 : 622}px">
  <div class="methods" role="radiogroup" aria-label="IPv{family} Method">
    <span class="title">IPv{family} Method</span>
    {#each METHODS[family] as [method, name], i (method)}
      <span style:grid-column={2 + (i % 2)}><CheckButton radio name="method-{family}" checked={ip.method === method} onchange={() => (ip.method = method)}>{name}</CheckButton></span>
    {/each}
  </div>
  {#if on.addresses}
    <div class="part">
      <span class="title addresses-title">Addresses</span>
      {@render table('addresses', ['Address', mask, 'Gateway'], false)}
    </div>
  {/if}
  <div class="part">
    <div class="head"><span class="title" class:off={!on.fields}>DNS</span>{@render automatic('DNS', ip.autoDns, !on.autoDns, () => (ip.autoDns = !ip.autoDns))}</div>
    <Entry
      label="DNS server address(es)" disabled={!on.fields} bind:value={ip.dns} state={early ? 'warning' : on.fields && wrongDns(ip.dns, family) ? 'error' : undefined}
      icon={early ? warning : undefined} iconLabel="Automatic DNS is enabled. Did you intend to disable Automatic DNS?"
    />
    <span class="caption" class:off={!on.fields}>Separate IP addresses with commas</span>
  </div>
  <div class="part">
    <div class="head"><span class="title" class:off={!on.fields}>Routes</span>{@render automatic('Routes', ip.autoRoutes, !on.autoRoutes, () => (ip.autoRoutes = !ip.autoRoutes))}</div>
    {@render table('routes', ['Address', mask, 'Gateway', 'Metric'], !on.fields)}
    <CheckButton checked={ip.neverDefault} disabled={!on.fields} onchange={(yes) => (ip.neverDefault = yes)}>Use this connection only for resources on its network</CheckButton>
  </div>
</div>

<style>
  .page { display: flex; flex-direction: column; gap: 6px; padding: 24px; }
  .methods { display: grid; grid-template-columns: auto auto auto; gap: 6px; }
  .title { font-weight: bold; }
  .methods .title { grid-row: 1; line-height: 28px; }
  .part { display: flex; flex-direction: column; gap: 6px; padding-top: 24px; }
  .part > :global(.entry) { flex: none; }
  .addresses-title { margin-bottom: 2px; line-height: 18px; }
  .head { display: flex; align-items: center; gap: 6px; height: 26px; }
  .auto { margin-left: auto; }
  .switch-button { display: flex; border-radius: 14px; }
  .switch-button[aria-checked] { filter: none; }
  :global(:root[data-focus-ring]) .switch-button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  .caption { font-size: .8333em; line-height: 17px; opacity: .55; }
  .off { opacity: .5; }
  .caption.off { opacity: .275; }
  .row { display: flex; padding: 2px; }
  .row.names { padding: 0; font-size: .8333em; line-height: 17px; text-align: center; opacity: .55; }
  .row.names.off { opacity: .275; }
  .names span { flex: 1 1; min-width: 0; }
  .names i { flex: none; width: 33px; }
  /* row.linked: the fields overlap by 1px, which shows as a line. */
  .row > :global(.entry:not(:first-child)) { margin-left: -1px; border-top-left-radius: 0; border-bottom-left-radius: 0; }
  .row > :global(.entry) { border-top-right-radius: 0; border-bottom-right-radius: 0; }
  .row > .adw-button { flex: none; margin-left: -1px; border-radius: 0 9px 9px 0; }
</style>
