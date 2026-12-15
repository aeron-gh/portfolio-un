<script lang="ts">
  import AlertDialog from '../adw/AlertDialog.svelte';
  import Popover from '../adw/Popover.svelte';
  import { sym } from './icons';
  import { isSupported, mountError, schemeOf } from './network';

  // NautilusNetworkAddressBar (nautilus-network-address-bar.blp): an entry, Connect, and a note on server addresses.
  let text = $state('');
  let info = $state<HTMLElement | null>(null);
  let failed = $state<string | null>(null);
  let entry = $state<HTMLInputElement>();
  const scheme = $derived(schemeOf(text));
  const ok = $derived(isSupported(scheme));

  // There is no network here: every mount fails at once, as gvfs does with no route out.
  const connect = () => ok && (failed = mountError(text));
  const PROTOCOLS = [
    ['AppleTalk', 'afp://'],
    ['File Transfer Protocol', 'ftp:// or ftps://'],
    ['Network File System', 'nfs://'],
    ['Samba', 'smb://'],
    ['SSH File Transfer Protocol', 'sftp:// or ssh://'],
    ['WebDAV', 'dav:// or davs://'],
  ];
</script>

<div class="toolbar">
  <div class="entry" class:error={scheme !== null && !ok}>
    <input
      bind:this={entry}
      bind:value={text}
      type="text"
      inputmode="url"
      placeholder="Server address"
      aria-label="Server address"
      spellcheck="false"
      autocomplete="off"
      onkeydown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault(); // else the same Enter presses the alert's Close as it takes the focus
        connect();
      }}
    />
    {#if text}
      <button class="icon" aria-label="Clear entry" tabindex="-1" onmousedown={(e) => e.preventDefault()} onclick={() => (text = '')}>
        <span class="sym" style:--icon={`url(${sym('edit-clear-symbolic')})`}></span>
      </button>
    {/if}
  </div>
  <button class="adw-button connect" disabled={!ok} onclick={connect}>Connect</button>
  <button
    class="adw-button flat circular"
    aria-label="Server Address Information"
    title="Server Address Information"
    aria-haspopup="dialog"
    aria-expanded={!!info}
    onclick={(e) => (info = info ? null : e.currentTarget)}
  >
    <span class="sym" style:--icon={`url(${sym('info-outline-symbolic')})`}></span>
  </button>
</div>
{#if info}
  <Popover anchor={info} label="Server Addresses" above onclose={() => (info = null)}>
    <div class="note">
      <h4>Server Addresses</h4>
      <p>Server addresses are made up of a protocol prefix and an address. Examples:</p>
      <p>smb://gnome.org, ssh://192.168.0.1, ftp://<wbr />[2001:db8::1]</p>
      <div class="grid">
        <b>Available Protocols</b><b>Prefix</b>
        {#each PROTOCOLS as [name, prefix] (name)}<span>{name}</span><span>{prefix}</span>{/each}
      </div>
    </div>
  </Popover>
{/if}
{#if failed}
  <AlertDialog heading="Unable to access location" body={failed} responses={[{ id: 'close', label: 'Close' }]} onresponse={() => {
    failed = null;
    entry?.focus();
  }} />
{/if}

<style>
  /* .toolbar: 6px round and between. */
  .toolbar { display: flex; align-items: center; gap: 6px; padding: 6px; }
  /* entry: 34 characters wide (max-width-chars), 290px as measured, and 6px more before its clear icon. */
  .entry { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 9px; border-radius: 9px; background: color-mix(in srgb, currentColor 10%, transparent); }
  .entry:focus-within { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  /* .error: the text red, and the focus ring with it. */
  .error { color: var(--adw-destructive); }
  .error:focus-within { outline-color: color-mix(in srgb, var(--adw-destructive) 50%, transparent); }
  input { width: 272px; border: 0; padding: 0; background: none; color: inherit; font: inherit; outline: none; }
  input::placeholder { color: inherit; opacity: .5; }
  .icon { display: grid; place-items: center; opacity: .7; }
  .icon:hover { opacity: 1; }
  /* button.text-button: 17px each side. */
  .connect { padding: 5px 17px; }
  /* The popover's box: 12px in, 6px between, the text 40 characters (320px) wide. */
  .note { display: flex; flex-direction: column; gap: 6px; width: 320px; margin: 12px; }
  h4 { margin: 0; font-size: 118%; font-weight: 700; text-align: center; }
  p { margin: 0; }
  .grid { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin-top: 12px; }
</style>
