<svelte:options css="injected" />

<script lang="ts">
  let { size = 16 }: { size?: number } = $props();
  const t = $derived((size - 16) / 48); // a large one is thinner for its size, with smaller gaps
  const width = $derived(2 + 4 * t);
</script>

<!-- AdwSpinner as Ubuntu draws it (adw-spinner-paintable-design-and-animation.patch). -->
<svg class="spinner" width={size} height={size} style:--gap="{11.46 - 5.73 * t}px" role="img" aria-label="Loading"><circle cx={size / 2} cy={size / 2} r={(size - width) / 2} stroke-width={width} pathLength="360" /></svg>

<style>
  /* Three arcs, six turns in 8 seconds. It turns with reduced motion too, as in GNOME. */
  .spinner { flex: none; animation: turn 8s cubic-bezier(.37, 0, .63, 1) infinite !important; }
  circle { fill: none; stroke: currentColor; animation: gaps 8s infinite !important; }
  @keyframes turn { from { rotate: 63deg; } to { rotate: 2223deg; } }
  /* The gaps grow to 0.5 radians and back, along the same sine curve. */
  @keyframes gaps {
    0%, 100% { stroke-dasharray: calc(120px - var(--gap)) var(--gap); animation-timing-function: cubic-bezier(.12, 0, .39, 0); }
    50% { stroke-dasharray: 91.35 28.65; animation-timing-function: cubic-bezier(.61, 1, .88, 1); }
  }
</style>
