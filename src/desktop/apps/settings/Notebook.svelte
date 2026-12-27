<svelte:options css="injected" />

<script lang="ts">
  // GtkNotebook: tabs over the page they open. Its pages are its owner's.
  import type { Snippet } from 'svelte';

  let { pages, page = $bindable(), framed = false, children }: {
    pages: readonly string[];
    page: string;
    /** notebook.frame: a line all round. */
    framed?: boolean;
    children: Snippet;
  } = $props();
  let root = $state<HTMLElement>();
  const tab = (name: string) => root?.querySelector<HTMLElement>(`[data-tab="${name}"]`);

  /** gtk_notebook_click: the focus goes into the page clicked, its text selected. */
  function show(to: string) {
    // but it stays on the tabs if it was there
    const onTabs = !!document.activeElement?.closest('.tabs') && root?.contains(document.activeElement);
    page = to;
    if (onTabs) return tab(to)?.focus();
    queueMicrotask(() => {
      const first = root?.querySelector<HTMLElement>('.body input:not(:disabled), .body [data-takes-focus]');
      first?.focus();
      if (first instanceof HTMLInputElement && first.type === 'text') first.select();
    });
  }
  function ontabkey(e: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    page = pages[Math.max(0, Math.min(pages.length - 1, pages.indexOf(page) + step))];
    tab(page)?.focus();
  }
</script>

<div class="notebook" class:framed bind:this={root}>
  <div class="tabs" role="tablist" tabindex="-1" onkeydown={ontabkey}>
    {#each pages as p (p)}<button class="tab" role="tab" aria-selected={p === page} tabindex={p === page ? 0 : -1} data-tab={p} onclick={() => show(p)}>{p}</button>{/each}
  </div>
  <div class="body" role="tabpanel" aria-label={page}>{@render children()}</div>
</div>

<style>
  .notebook { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .framed { border: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  /* notebook > header.top > tabs > tab */
  .tabs { flex: none; display: flex; gap: 8px; height: 37px; padding: 0 8px; box-shadow: inset 0 -1px color-mix(in srgb, currentColor 15%, transparent); }
  .tab { flex: none; height: 37px; min-width: 54px; padding: 3px 12px 4px; line-height: 30px; }
  .tab:hover { background: color-mix(in srgb, currentColor 7%, transparent); box-shadow: inset 0 -4px color-mix(in srgb, currentColor 15%, transparent); }
  .tab[aria-selected='true'] { box-shadow: inset 0 -4px var(--accent); }
  :global(:root[data-focus-ring]) .tab:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .body { flex: 1; min-height: 0; overflow: auto; background: var(--view-bg); }
</style>
