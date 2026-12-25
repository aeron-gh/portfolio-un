<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';

  // AdwPreferencesPage under an AdwToolbarView's header: groups 24px apart in a clamp, scrolling as one.
  let { min, fit = false, fill = false, foot = false, description, children }: {
    /** The content's minimum width, when it is over 400px. */
    min?: number;
    /** Its last part takes the height that is left, and scrolls by itself. */
    fit?: boolean;
    /** Its last part takes the height that is left, and the page scrolls. */
    fill?: boolean;
    /** There is a bar under it, with a line while more is below. */
    foot?: boolean;
    description?: string | Snippet;
    children: Snippet;
  } = $props();
  let scroller = $state<HTMLElement>();
  let scrolled = $state(false);
  let [view, total, top] = $state([0, 0, 0]);
</script>

<div class="body">
  <div class="scroller" bind:this={scroller} bind:clientHeight={view} onscroll={() => (scrolled = (top = scroller!.scrollTop) > 0)}>
    <div class="adw-clamp groups" class:fit class:fill bind:offsetHeight={total} style:--clamp-min={min && `${min}px`}>{#if description}<p>{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}</p>{/if}{@render children()}</div>
  </div>
  {#if scrolled}<div class="undershoot"></div>{/if}
  {#if foot && total - view - top >= 1}<div class="undershoot below"></div>{/if}
  <Scrollbar target={scroller} />
</div>

<style>
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; min-width: 0; overflow: hidden auto; scrollbar-width: none; container-type: inline-size; }
  .groups { display: flex; flex-direction: column; gap: 24px; padding-block: 24px; }
  .fit { height: 100%; }
  .fill { min-height: 100%; }
  .fill > :global(:last-child) { flex: 1 0 auto; }
  .fit > :global(*) { flex-shrink: 0; }
  .fit > :global(:last-child) { flex: 0 1 auto; min-height: 46px; }
  p { margin: 0; line-height: round(up, 140%, 1px); opacity: .55; } /* .body.dimmed */
  p :global(b) { line-height: 0; } /* a bold word makes no line taller */
  .undershoot {
    position: absolute; left: 0; right: 0; top: 0; z-index: 1; height: 4px; pointer-events: none; box-shadow: inset 0 1px color-mix(in srgb, var(--adw-shade) 75%, transparent);
    background: linear-gradient(to bottom, color-mix(in srgb, var(--adw-shade) 75%, transparent), transparent 4px);
  }
  .below { top: auto; bottom: 0; rotate: 180deg; }
</style>
