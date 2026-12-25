<svelte:options css="injected" />

<script lang="ts">
  // Connect to Hidden Wi-Fi Network: libnma's nma-wifi-dialog.c and wifi.ui.
  import { layers } from '../../system/layers.svelte';
  import { close, fitToContent } from '../../wm/wm.svelte';
  import Entry from '../adw/Entry.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import wireless from '../../shell/icons/network-wireless-symbolic.svg?url';
  import type { AppProps } from '../registry';
  import { isSsid } from './network';
  import { fieldsOf, HIDDEN_KINDS, isSecure, type Security } from './security';
  import SecurityFields from './SecurityFields.svelte';

  let { winId }: AppProps = $props();
  let name = $state('');
  const security = $state<Security>({ kind: 'none', values: {} });
  const ready = $derived(isSsid(name) && isSecure(security));

  // The window is as large as its fields. The widest are the list of kinds and "No CA certificate is required".
  const fields = $derived(fieldsOf(security));
  const login = $derived(security.kind === 'enterprise');
  // At 491px our letters are 1px wider than Pango's, so the text says itself where its first line ends.
  const width = $derived(!login ? 488 : fields.some((f) => f.id.endsWith('no-ca')) ? 501 : 491);
  let height = $state(0);
  $effect(() => {
    if (height) fitToContent(winId, height, width);
  });
  // ponytail: no network answers to a name, so Connect only closes the window.
  const done = () => close(winId);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="hidden-network" class:login bind:offsetHeight={height} onkeydown={(e) => e.key === 'Escape' && !layers.open && done()} onmousedown={keepFocus}>
  <HeaderBar />
  <div class="intro">
    <span class="sym" style:--icon={`url(${wireless})`}></span>
    <div><h2>Hidden Wi-Fi network</h2><p>Enter the name and security details{width === 491 ? '\u00a0' : ' '}of the hidden Wi-Fi network you wish to connect to.</p></div>
  </div>
  <div class="form" class:fields={fields.length}>
    <div class="line"><span class="name">Network name</span><Entry label="Network name" bind:value={name} /></div>
    <SecurityFields {security} kinds={HIDDEN_KINDS} label="Wi-Fi security" checked={isSsid(name)} />
  </div>
  <div class="actions">
    <!-- svelte-ignore a11y_autofocus -->
    <button class="adw-button text" style:min-width="80px" autofocus onclick={done}>Cancel</button>
    <button class="adw-button text" style:min-width="92px" disabled={!ready} onclick={done}>Connect</button>
  </div>
</div>

<style>
  .hidden-network { flex: none; display: flex; flex-direction: column; background: var(--win-bg); color: var(--win-fg); --names: 98px; }
  /* headerbar.default-decoration */
  .hidden-network > :global(.headerbar) { min-height: 37px; padding: 3px 3px 4px; z-index: 1; box-shadow: inset 0 -1px var(--hb-shade), 0 1px color-mix(in srgb, var(--hb-shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--hb-shade) 50%, transparent); }
  .hidden-network :global(.controls button) { min-width: 30px; padding: 4px; }
  .hidden-network :global(.ctl) { width: 22px; height: 22px; }
  .intro { display: flex; gap: 36px; height: 109px; padding: 24px 24px 12px; }
  .intro .sym { margin: -1px 7px 0; }
  /* Two columns, 30px and 85px at least, share the rest equally. */
  .login { --names: 254px; }
  .login .intro { display: grid; grid-template-columns: calc(50% - 45.5px) 1fr; height: 127px; }
  .login .intro .sym { margin: -1px auto 0; }
  .login p { margin-right: -4px; }
  h2 { margin: 0; font-size: 1.2em; line-height: 21px; font-weight: bold; }
  p { margin: 17.67px 0 0; line-height: 17.67px; }
  .form { padding: 12px; }
  .form.fields { padding-bottom: 6px; }
  .line { display: grid; grid-template-columns: var(--names) minmax(0, 1fr); gap: 6px; margin-bottom: 6px; }
  .name { align-self: center; text-align: right; }
  .actions { display: flex; justify-content: end; gap: 6px; padding: 12px 6px 6px; }
</style>
