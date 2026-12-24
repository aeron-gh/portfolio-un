<svelte:options css="injected" />

<script lang="ts">
  import './adw.css';

  // The radio of a GtkCheckButton. With a tick it is a check box.
  let { checked, tick }: { checked: boolean; tick?: string } = $props();
</script>

<span class="radio" class:check={tick} class:checked style:--tick={tick && `url(${tick})`}></span>

<style>
  .radio { flex: none; width: 20px; height: 20px; border-radius: 50%; box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 15%, transparent); transition: background 200ms var(--ease), box-shadow 200ms var(--ease); }
  .radio:hover { box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 20%, transparent); }
  .radio:active { background-color: color-mix(in srgb, currentColor 25%, transparent); box-shadow: none; }
  .checked, .checked:hover { background: radial-gradient(circle, white 3.5px, var(--accent) 4.2px); box-shadow: none; } /* bullet-symbolic */
  .check { border-radius: 6px; }
  .check.checked, .check.checked:hover { background: var(--accent); }
  .check.checked::before { content: ''; display: block; height: 100%; background: white; mask: var(--tick) center / 14px no-repeat; }
</style>
