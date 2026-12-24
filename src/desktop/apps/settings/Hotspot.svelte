<svelte:options css="injected" />

<script lang="ts">
  // Turn On Wi-Fi Hotspot?: cc-wifi-hotspot-dialog.blp and .c.
  import { layers } from '../../system/layers.svelte';
  import { close } from '../../wm/wm.svelte';
  import Entry from '../adw/Entry.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import type { AppProps } from '../registry';
  import { saved } from './connection.svelte';
  import { bytesOf, isPassphrase, isSsid } from './network';

  let { winId }: AppProps = $props();
  let name = $state('aeron'); // the computer's name
  let password = $state('');
  const nameError = $derived(isSsid(name) ? '' : name ? 'Network name is too long' : 'Network name cannot be empty');
  const passwordError = $derived(
    !password || isPassphrase(password) ? '' : bytesOf(password) < 8 ? 'Must have a minimum of 8 characters' : 'Must have a maximum of 63 characters',
  );

  /** get_random_wpa_key. Only the icon of a wrong password still leads here, as in the real one. */
  function generate() {
    const all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    password = [...crypto.getRandomValues(new Uint32Array(8))].map((n) => all[n % all.length]).join('');
  }
  // ponytail: a page can open no hotspot, so Turn On only closes the window.
  const done = () => close(winId);
</script>

{#snippet start()}<button class="adw-button text" onclick={done}>Cancel</button>{/snippet}
{#snippet end()}<!-- svelte-ignore a11y_autofocus --><button class="adw-button text suggested" autofocus disabled={!!(nameError || passwordError)} onclick={done}>Turn On</button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="hotspot" onkeydown={(e) => e.key === 'Escape' && !layers.open && done()} onmousedown={keepFocus}>
  <HeaderBar controls={false} {start} {end} />
  <div class="content">
    <p>Wi-Fi hotspot allows others to share your internet connection, by creating a Wi-Fi network that they can connect to. To do this, you must have an internet connection through a source other than Wi-Fi.</p>
    {#if saved.home}<p>Turning on the hotspot will disconnect from <b>Home</b>, and it will not be possible to access the internet through Wi-Fi.</p>{/if}
    <div class="form">
      <span class="name">Network Name</span><Entry label="Network Name" maxlength={64} state={nameError ? 'error' : undefined} bind:value={name} />
      <span class="error">{nameError}</span>
      <span class="name">Password</span>
      <Entry label="Password" maxlength={64} placeholder="Autogenerate Password" state={passwordError ? 'error' : undefined} iconLabel="Generate Random Password" onicon={generate} bind:value={password} />
      <span class="error">{passwordError}</span>
    </div>
  </div>
</div>

<style>
  .hotspot { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .content { display: flex; flex-direction: column; gap: 20px; padding: 30px 30px 29px; overflow: auto; }
  p { margin: 0; line-height: 17.67px; }
  p:first-child { height: 71px; }
  p:nth-child(2) { height: 36px; }
  /* GtkDialog: its two buttons are equally wide, and its header drops a shadow. */
  .hotspot :global(.headerbar) { z-index: 1; box-shadow: inset 0 -1px var(--hb-shade), 0 1px color-mix(in srgb, var(--hb-shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--hb-shade) 50%, transparent); }
  .hotspot :global(.headerbar .adw-button) { width: 89px; padding-inline: 0; }
  .form { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 12px; margin-top: 18px; }
  .name { align-self: center; text-align: right; }
  .error { grid-column: 2; height: 17px; font-size: .8333em; line-height: 17px; opacity: .55; }
</style>
