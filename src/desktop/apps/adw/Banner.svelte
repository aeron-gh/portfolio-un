<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { slide } from 'svelte/transition';
  import { prefersReducedMotion } from 'svelte/motion';
  import './adw.css';

  // AdwBanner under a header bar: one line and a button, sliding away when it is no longer needed.
  let { title, button, shown = true, onbutton, end }: {
    title: string;
    button?: string;
    shown?: boolean;
    onbutton?: () => void;
    /** In place of the button. */
    end?: Snippet;
  } = $props();
</script>

{#if shown}
  <div class="banner" class:plain={end} role="group" aria-label={title} transition:slide={{ duration: prefersReducedMotion.current ? 0 : 250 }}>
    <span>{title}</span>
    {#if end}<div class="end">{@render end()}</div>{:else}<button class="adw-button text suggested" onclick={onbutton}>{button}</button>{/if}
  </div>
{/if}

<style>
  .banner { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 46px; padding: 6px; background: color-mix(in srgb, #7d7d83 30%, var(--win-bg)); }
  :global(.window.backdrop) .banner { background: color-mix(in srgb, #7d7d83 15%, var(--win-bg)); }
  :global(.window.backdrop) .banner > * { opacity: .5; }
  span { grid-column: 2; text-align: center; font-weight: bold; }
  button, .end { justify-self: end; }
  .plain { min-height: 42px; padding: 0; } /* its padding belongs to the button it lacks */
  .end { margin-right: 3px; }
</style>
