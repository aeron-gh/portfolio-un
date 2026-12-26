<svelte:options css="injected" />

<script lang="ts">
  // AdwActionRow with a GtkScale at its end, and marks under it. The scale grows with the row, or is 240px wide.
  import type { ComponentProps } from 'svelte';
  import Scale from '../adw/Scale.svelte';

  let { title, wide = false, ...scale }: { title: string; wide?: boolean } & Omit<ComponentProps<typeof Scale>, 'label'> = $props();
  /** Its natural width: 24px of padding and the words under it. */
  const BASIS: Record<string, number> = { Slow: 85, Short: 95, Small: 103 };
</script>

<div class="adw-row" class:wide style:--basis="{BASIS[scale.markText?.[0] ?? '']}px">
  <span class="titles">{title}</span>
  <Scale label={title} {...scale} />
</div>

<style>
  .titles { flex-basis: auto; }
  div > :global(.scale) { flex-basis: var(--basis); }
  .wide > :global(.scale) { flex: none; width: 240px; box-sizing: border-box; }
</style>
