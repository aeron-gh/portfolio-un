<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';

  // AdwPreferencesPage under an AdwToolbarView's header: groups 24px apart in a clamp, scrolling as one.
  let { min, description, children }: { /** The content's minimum width, when it is over 400px. */ min?: number; description?: string | Snippet; children: Snippet } = $props();
  let scroller = $state<HTMLElement>();
  let scrolled = $state(false);
</script>

<div class="body">
  <div class="scroller" bind:this={scroller} onscroll={() => (scrolled = scroller!.scrollTop > 0)}>
    <div class="adw-clamp groups" style:--clamp-min={min && `${min}px`}>{#if description}<p>{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}</p>{/if}{@render children()}</div>
  </div>
  {#if scrolled}<div class="undershoot"></div>{/if}
  <Scrollbar target={scroller} />
</div>

<style>
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; min-width: 0; overflow: hidden auto; scrollbar-width: none; container-type: inline-size; }
  .groups { display: flex; flex-direction: column; gap: 24px; padding-block: 24px; }
  p { margin: 0; line-height: round(up, 140%, 1px); opacity: .55; } /* .body.dimmed */
  .undershoot {
    position: absolute; left: 0; right: 0; top: 0; z-index: 1; height: 4px; pointer-events: none; box-shadow: inset 0 1px color-mix(in srgb, var(--adw-shade) 75%, transparent);
    background: linear-gradient(to bottom, color-mix(in srgb, var(--adw-shade) 75%, transparent), transparent 4px);
  }
</style>
