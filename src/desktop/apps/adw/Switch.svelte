<svelte:options css="injected" />

<script lang="ts">
  // GtkSwitch, drawn only: the row or the button around it is the control.
  let { checked }: { checked: boolean } = $props();
</script>

<span class="switch" class:checked></span>

<style>
  /* switch and switch > slider (libadwaita 1.9): a 20px slider with 3px around it. */
  .switch {
    position: relative; flex: none; width: 46px; padding: 3px; border-radius: 14px; background-color: color-mix(in srgb, currentColor 15%, transparent);
    transition: background-color 200ms var(--ease);
  }
  .switch::before {
    content: ''; display: block; width: 20px; height: 20px; border-radius: 50%; background: color-mix(in srgb, white 80%, var(--view-bg)); box-shadow: 0 2px 4px rgb(0 0 6 / 20%);
    transition: translate 200ms var(--ease);
  }
  .switch:hover { background-color: color-mix(in srgb, currentColor 20%, transparent); }
  .switch:active { background-color: color-mix(in srgb, currentColor 25%, transparent); }
  .switch:hover::before, .checked::before { background: white; }
  .checked, .checked:hover, .checked:active { background-color: var(--accent); }
  .checked:hover { background-image: linear-gradient(rgb(255 255 255 / 10%), rgb(255 255 255 / 10%)); }
  .checked:active { background-image: linear-gradient(rgb(0 0 6 / 20%), rgb(0 0 6 / 20%)); }
  .checked::before { translate: 20px 0; }
  /* GtkSwitch's switch-off and switch-on images, for On/Off Shapes. */
  :global(:root[data-status-shapes]) .switch::after { content: ''; position: absolute; box-sizing: border-box; top: 8px; left: 28px; width: 10px; height: 10px; border: 2px solid; border-radius: 50%; }
  :global(:root[data-status-shapes]) .checked::after { top: 7px; left: 12px; width: 2px; height: 12px; border: 0; border-radius: 0; background: #fff; }
</style>
