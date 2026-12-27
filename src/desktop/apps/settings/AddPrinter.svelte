<svelte:options css="injected" />

<script lang="ts">
  // "Add Printer": pp-new-printer-dialog.ui. The window looks for printers, and there are none.
  import { onMount } from 'svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import Spinner from '../adw/Spinner.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import type { AppProps } from '../registry';
  import printer from './icons/org.gnome.Settings-printers-symbolic.svg?url';

  let { winId }: AppProps = $props();
  let searching = $state(true);
  // ponytail: a page cannot look for printers, so the search ends after the 3 seconds the real one takes.
  onMount(() => {
    const end = setTimeout(() => (searching = false), 3000);
    return () => clearTimeout(end);
  });
</script>

{#snippet start()}<button class="adw-button text" onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" disabled>Add</button>{/snippet}
{#snippet spinner()}<Spinner size={64} />{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="add-printer" onmousedown={keepFocus}>
  <div class="found">
    {#if searching}<StatusPage art={spinner} title="Searching for Printers" />
    {:else}<StatusPage icon={printer} title="No Printers Found" />{/if}
  </div>
  <div class="bar"><SearchEntry chars={20} placeholder="Enter a network address or search for a printer" /></div>
  <HeaderBar flat controls={false} {start} {end} />
</div>

<style>
  .add-printer { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--view-bg); color: var(--view-fg); }
  .add-printer > :global(.headerbar) { order: -1; } /* Tab goes from the list to the entry, and then to Cancel */
  .add-printer :global(.headerbar .adw-button) { min-width: 82px; } /* as wide as "Unlock", which can take the place of Add */
  .found { flex: 1; min-height: 0; display: flex; }
  .bar { flex: none; display: grid; padding: 12px; } /* .toolbar and searchbar, 6px each */
</style>
