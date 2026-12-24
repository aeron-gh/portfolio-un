<svelte:options css="injected" />

<script lang="ts">
  // GtkLevelBar, continuous: 8px high.
  let { value, colour = 'var(--accent)', label }: { /** 0 to 1. */ value: number; colour?: string; label?: string } = $props();
</script>

<div class="levelbar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={1} aria-valuenow={value} style:--v={value} style:--colour={colour}></div>

<style>
  .levelbar { position: relative; height: 8px; border-radius: 99px; background: color-mix(in srgb, currentColor 15%, transparent); }
  .levelbar::before { content: ''; position: absolute; inset: 0 auto 0 0; width: calc(100% * var(--v)); border-radius: 99px; background: var(--colour); }
</style>
