<svelte:options css="injected" />

<script lang="ts">
  // The window of one connection: net-connection-editor.c and connection-editor.blp. Its pages are its owner's.
  import type { Snippet } from 'svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Notebook from './Notebook.svelte';

  let { winId, pages, page = $bindable(), action = 'Apply', wrong, onapply, children }: {
    winId: string;
    /** None: no tabs yet, and no button to save. */
    pages: readonly string[];
    page: string;
    action?: string;
    /** The page that cannot be saved as it is. */
    wrong?: string;
    onapply: () => void;
    children: Snippet;
  } = $props();
</script>

{#snippet start()}<!-- svelte-ignore a11y_autofocus --><button class="adw-button text" style:min-width="80px" autofocus onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}{#if pages.length}<button class="adw-button text suggested" style:min-width={action === 'Apply' ? '74px' : undefined} disabled={!!wrong} title={wrong && `Invalid setting ${wrong}`} onclick={onapply}>{action}</button>{/if}{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="editor" onmousedown={keepFocus}>
  <HeaderBar flat controls={false} {start} {end} />
  {#if pages.length}
    <Notebook {pages} bind:page>{@render children()}</Notebook>
  {:else}
    {@render children()}
  {/if}
</div>

<style>
  .editor { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
</style>
