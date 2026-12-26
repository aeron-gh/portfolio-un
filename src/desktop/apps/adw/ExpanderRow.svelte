<svelte:options css="injected" />

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import { icon } from '../icons';
  import './adw.css';
  import Switch from './Switch.svelte';

  // AdwExpanderRow with its own switch: the rows inside show only while it is on, and turning it on opens them.
  let { title, subtitle, on, onchange, children }: {
    title: string;
    subtitle?: string;
    on: boolean;
    onchange: (on: boolean) => void;
    children: Snippet;
  } = $props();
  let open = $state(false);
  // adw_expander_row_set_enable_expansion: every change of the switch opens or closes the row.
  let was = untrack(() => on);
  $effect.pre(() => {
    if (on !== was) open = was = on;
  });
</script>

<div class="expander">
  <div class="adw-row activatable head">
    <button class="whole" aria-expanded={open} aria-label={title} onclick={() => (open = on && !open)}></button>
    <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
    <button class="enable" role="switch" aria-checked={on} aria-label={title} onclick={() => onchange(!on)}><Switch checked={on} /></button>
    <span class="sym arrow" class:open class:off={!on} style:--icon={`url(${icon('pan-down-symbolic')})`}></span>
  </div>
  {#if open}<div class="nested" transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}>{@render children()}</div>{/if}
</div>

<style>
  .head { position: relative; }
  .whole { position: absolute; inset: 0; border-radius: inherit; outline: none; }
  :global(:root[data-focus-ring]) .whole:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
  .enable { position: relative; display: flex; border-radius: 14px; }
  .arrow { margin-left: 3px; rotate: 180deg; opacity: .55; transition: rotate 200ms var(--ease); }
  .arrow.open { rotate: 0deg; opacity: 1; color: var(--adw-accent); }
  .arrow.off { filter: opacity(50%); }
  .nested { background: color-mix(in srgb, var(--adw-card-shade) 50%, transparent); }
  /* Every row has its line and square corners, but for the first and the last one of the whole list. */
  .head, .nested > :global(.adw-row) { min-height: 55px; border-radius: 0; border-bottom: 1px solid var(--adw-card-shade); }
  .expander:first-child > .head { border-top-left-radius: 12px; border-top-right-radius: 12px; }
  .expander:last-child > .head:last-child, .expander:last-child > .nested > :global(.adw-row:last-child) { min-height: 54px; border-radius: 0 0 12px 12px; border-bottom: 0; }
  .expander:only-child > .head:last-child { border-radius: 12px; }
  .expander:last-child > .nested { border-radius: 0 0 12px 12px; }
</style>
