<svelte:options css="injected" />

<script lang="ts">
  // The window of one connection: net-connection-editor.c and connection-editor.blp. Its pages are its owner's.
  import type { Snippet } from 'svelte';
  import { layers } from '../../system/layers.svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';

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
  let root = $state<HTMLElement>();
  const tab = (name: string) => root?.querySelector<HTMLElement>(`[data-tab="${name}"]`);

  /** gtk_notebook_click: the focus goes into the page clicked, its text selected, unless it was on the tabs already. */
  function show(to: string) {
    const onTabs = !!document.activeElement?.closest('.tabs') && root?.contains(document.activeElement);
    page = to;
    if (onTabs) return tab(to)?.focus();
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
    page = pages[Math.max(0, Math.min(pages.length - 1, pages.indexOf(page) + step))];
    tab(page)?.focus();
  }
</script>

{#snippet start()}<!-- svelte-ignore a11y_autofocus --><button class="adw-button text" style:min-width="80px" autofocus onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}{#if pages.length}<button class="adw-button text suggested" style:min-width={action === 'Apply' ? '74px' : undefined} disabled={!!wrong} title={wrong && `Invalid setting ${wrong}`} onclick={onapply}>{action}</button>{/if}{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="editor" bind:this={root} {onkeydown} onmousedown={keepFocus}>
  <HeaderBar flat controls={false} {start} {end} />
  {#if pages.length}
    <div class="tabs" role="tablist" tabindex="-1" onkeydown={ontabkey}>
      {#each pages as p (p)}<button class="tab" role="tab" aria-selected={p === page} tabindex={p === page ? 0 : -1} data-tab={p} onclick={() => show(p)}>{p}</button>{/each}
    </div>
    <div class="body" role="tabpanel" aria-label={page}>{@render children()}</div>
  {:else}
    {@render children()}
  {/if}
</div>

<style>
  .editor { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  /* notebook > header.top > tabs > tab */
  .tabs { flex: none; display: flex; gap: 8px; height: 37px; padding: 0 8px; box-shadow: inset 0 -1px color-mix(in srgb, currentColor 15%, transparent); }
  .tab { flex: none; height: 37px; min-width: 54px; padding: 3px 12px 4px; line-height: 30px; }
  .tab:hover { background: color-mix(in srgb, currentColor 7%, transparent); box-shadow: inset 0 -4px color-mix(in srgb, currentColor 15%, transparent); }
  .tab[aria-selected='true'] { box-shadow: inset 0 -4px var(--accent); }
  :global(:root[data-focus-ring]) .tab:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .body { flex: 1; min-height: 0; overflow: auto; background: var(--view-bg); }
</style>
