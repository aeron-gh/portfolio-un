<svelte:options css="injected" />

<script lang="ts">
  let { size = 16 }: { size?: number } = $props();
</script>

<!-- AdwSpinner as Ubuntu draws it (adw-spinner-paintable-design-and-animation.patch). -->
<svg class="spinner" viewBox="0 0 16 16" width={size} height={size} role="img" aria-label="Loading"><circle cx="8" cy="8" r="7" pathLength="360" /></svg>

<style>
  /* Three arcs, six turns in 8 seconds. It turns with reduced motion too, as in GNOME. */
  .spinner { flex: none; animation: turn 8s cubic-bezier(.37, 0, .63, 1) infinite !important; }
  circle { fill: none; stroke: currentColor; stroke-width: 2; animation: gaps 8s infinite !important; }
  @keyframes turn { from { rotate: 63deg; } to { rotate: 2223deg; } }
  /* The gaps grow from 0.2 to 0.5 radians and back, along the same sine curve. */
  @keyframes gaps {
    0%, 100% { stroke-dasharray: 108.54 11.46; animation-timing-function: cubic-bezier(.12, 0, .39, 0); }
    50% { stroke-dasharray: 91.35 28.65; animation-timing-function: cubic-bezier(.61, 1, .88, 1); }
  }
</style>
