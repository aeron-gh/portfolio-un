<svelte:options css="injected" />

<script lang="ts">
  // openvpn-advanced-dialog of the OpenVPN plugin. What each field is stands in openvpn.ts.
  import { untrack } from 'svelte';
  import CheckButton from '../adw/CheckButton.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import Entry from '../adw/Entry.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import type { AppProps } from '../registry';
  import FileButton from './FileButton.svelte';
  import GtkDialog from './GtkDialog.svelte';
  import Notebook from './Notebook.svelte';
  import { FIELDS, GENERAL, isOff, isWrong, kept, valueOf } from './openvpn';
  import SecretEntry from './SecretEntry.svelte';
  import type { Values } from './security';

  let { winId, args }: AppProps = $props();
  const { values, isStatic, onapply } = untrack(() => args) as { values: Values; isStatic: boolean; onapply: (to: Values) => void };
  let v = $state(values);
  let page = $state('General');
  const pages = ['General', 'Security', ...(isStatic ? [] : ['TLS Authentication']), 'Proxies', 'Misc'];

  function flip(id: string, on: boolean) {
    v[id] = on ? 'on' : 'off';
    // one CRL at a time
    if (on && id === 'crl-file-on') v['crl-dir-on'] = 'off';
    if (on && id === 'crl-dir-on') v['crl-file-on'] = 'off';
  }
</script>

{#snippet field(id: string)}
  {@const f = FIELDS[id]}
  {@const disabled = isOff(v, id)}
  {#if f.type === 'check'}
    <span class="check" title={f.tip}><CheckButton checked={v[id] === 'on'} {disabled} onchange={(on) => flip(id, on)}>{f.label}</CheckButton></span>
  {:else if f.type === 'spin'}
    <span class="spin" style:width={f.width && `${f.width}px`}><SpinButton flat label={f.label} title={f.tip} min={f.min} max={f.max} value={Number(valueOf(v, id))} text={valueOf(v, id)} {disabled} onchange={(n) => (v[id] = String(n))} /></span>
  {:else if f.type === 'combo'}
    <ComboBox label={f.label} title={f.tip} options={f.options} {disabled} bind:value={() => valueOf(v, id), (to) => (v[id] = to)} />
  {:else if f.type === 'file'}
    <FileButton label={f.label} title={f.tip} {disabled} />
  {:else if id === 'proxy-password'}
    <SecretEntry values={v} {id} label={f.label} title={f.tip} hidden={v['proxy-show'] !== 'on'} first="user" {disabled} />
  {:else}
    <span class="text" style:width={f.width && `${f.width}px`}><Entry label={f.label} title={f.tip} state={isWrong(v, id) ? 'error' : undefined} marked={false} placeholder={id === 'dev' ? '(automatic)' : undefined} {disabled} bind:value={() => valueOf(v, id), (to) => (v[id] = to)} /></span>
  {/if}
{/snippet}
{#snippet named(id: string, off = isOff(v, id))}<span class="name" class:off>{FIELDS[id].label}</span>{@render field(id)}{/snippet}

<GtkDialog {winId} title="Advanced Properties" action="Apply" width={74} disabled={isWrong(v, 'name')} onaction={() => onapply(kept($state.snapshot(v)))}>
  <Notebook {pages} bind:page framed>
    <div class="page">
      {#if page === 'General'}
        {#each GENERAL as [check, ...behind] (check)}
          <div class="line">
            {@render field(check)}
            {#each behind as id (id)}{#if id === 'dev'}<span>and name</span>{/if}{@render field(id)}{/each}
          </div>
        {/each}
      {:else if page === 'Security'}
        <div class="grid wide">
          {@render named('cipher')}
          {@render field('keysize-on')}{@render field('keysize')}
          {@render named('data-ciphers')}
          {@render named('fallback')}
          {@render named('hmac')}
          {@render field('crl-file-on')}{@render field('crl-file')}
          {@render field('crl-dir-on')}{@render field('crl-dir')}
          {@render field('no-negotiation')}
        </div>
      {:else if page === 'TLS Authentication'}
        <div class="grid">
          {@render named('name-check')}
          {@render named('name', false)}
        </div>
        {#each ['usage', 'ns'] as id (id)}
          <div class="peer">{@render field(`${id}-on`)}{@render named(id)}</div>
        {/each}
        <h2 title="Add an additional layer of encryption or HMAC authentication.">Additional TLS authentication or encryption</h2>
        <div class="grid inner">
          {@render named('extra-mode')}
          {@render named('extra-key')}
          {@render named('direction')}
          {@render named('extra-certs')}
          {@render named('tls-cipher')}
        </div>
        <h2 class="last" title="Controls min and max version allowed for TLS.">TLS version control</h2>
        <div class="grid inner versions">
          {@render named('tls-min')}{@render field('tls-highest')}
          {@render named('tls-max')}
        </div>
      {:else if page === 'Proxies'}
        <div class="grid">
          {@render named('proxy')}
          <em class:off={isOff(v, 'proxy-server')}>Select this option if your organization requires the use of a proxy server to access the Internet.</em>
          <span class="name" class:off={isOff(v, 'proxy-server')}>Server Address</span>
          <div class="server">{@render field('proxy-server')}{@render named('proxy-port')}</div>
          <div class="second">{@render field('proxy-retry')}</div>
          {@render named('proxy-user')}
          {@render named('proxy-password')}
          <div class="second">{@render field('proxy-show')}</div>
        </div>
      {:else}
        <div class="grid misc">
          {@render field('discovery-on')}<span class="half">{@render field('discovery')}</span>
          {@render field('timeout-on')}{@render field('timeout')}
          {@render field('peer-info')}
        </div>
      {/if}
    </div>
  </Notebook>
</GtkDialog>

<style>
  .page { padding: 12px; white-space: nowrap; }
  .line { display: flex; align-items: center; gap: 6px; height: 34px; }
  .line + .line { margin-top: 6px; }
  .line > :global(.combo), .half > :global(.combo) { flex: none; }
  .check { display: block; }
  .spin { display: flex; }
  .text { display: block; min-width: 0; }
  .name { align-self: center; text-align: right; }
  .off { opacity: .5; }
  .grid { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px; align-items: center; }
  .wide { row-gap: 12px; }
  .peer { display: grid; grid-template-columns: max-content max-content; gap: 3px 6px; margin-top: 21px; }
  .peer > :first-child { grid-column: 1 / -1; }
  .peer .name { text-align: left; }
  h2 { margin: 33px 0 12px; font-size: 1em; font-weight: bold; line-height: 18px; }
  .last { margin-bottom: 6px; }
  .inner { margin-left: 24px; }
  .versions { grid-template-columns: max-content minmax(0, 1fr) max-content; }
  em { grid-column: 2; line-height: 18px; letter-spacing: -.22px; } /* as wide as Ubuntu's own italic, which is not loaded */
  .second { grid-column: 2; }
  .server { display: flex; }
  .server > .text { width: 263px; }
  .server > .name { flex: 1; }
  .server > .spin { width: 213px; }
  .misc { grid-auto-rows: 34px; }
  .half { display: flex; }
</style>
