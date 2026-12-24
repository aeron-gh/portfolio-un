<svelte:options css="injected" />

<script lang="ts">
  // AdwToggleGroup with text toggles of one width.
  let { labels, selected, label, onselect }: { labels: string[]; selected: number; label: string; onselect: (i: number) => void } = $props();
</script>

<div class="toggles" role="radiogroup" aria-label={label}>
  {#each labels as text, i (i)}
    {#if i}<span class="separator"></span>{/if}
    <button role="radio" aria-checked={selected === i} data-takes-focus onclick={() => onselect(i)}>{text}</button>
  {/each}
</div>

<style>
  /* toggle-group (libadwaita 1.9): 3px of padding, and toggles that fill the rest of 34px. */
  .toggles { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr auto; padding: 3px; border-radius: 9px; background: color-mix(in srgb, currentColor 10%, transparent); }
  /* should_hide_separators: beside the chosen toggle, the one under the pointer and the one the keys are on. */
  .separator { width: 1px; margin: 3px 1px; background: color-mix(in srgb, currentColor 15%, transparent); transition: opacity 200ms var(--ease); }
  button:is([aria-checked='true'], :hover) + .separator, .separator:has(+ button:is([aria-checked='true'], :hover)) { opacity: 0; }
  :global(:root[data-focus-ring]) :is(button:focus + .separator, .separator:has(+ button:focus)) { opacity: 0; }
  button {
    min-width: 40px; height: 28px; padding: 0 8px; border-radius: 6px; font-weight: bold;
    outline: 0 solid transparent; outline-offset: 4px; transition: background 200ms var(--ease), outline-color 200ms var(--ease), outline-width 200ms var(--ease), outline-offset 200ms var(--ease);
  }
  button:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  button:active { background: color-mix(in srgb, currentColor 16%, transparent); }
  button[aria-checked='true'] { background: var(--adw-toggle-bg); box-shadow: 0 1px 3px 1px rgb(0 0 6 / 7%), 0 2px 6px 2px rgb(0 0 6 / 3%); }
  :global(:root[data-focus-ring]) button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 0; }
</style>
