<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';

  // A row whose activatable-widget is the GtkComboBox at its end: a click on the row, or Enter, opens the list.
  let { title, disabled = false, first = false, children }: {
    title: string;
    disabled?: boolean;
    /** It has the focus when its window opens. */
    first?: boolean;
    children: Snippet;
  } = $props();
  let row = $state<HTMLElement>();
  const open = () => row!.querySelector<HTMLElement>('button')!.click();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
<div
  bind:this={row} class="adw-row" class:activatable={!disabled} tabindex={disabled ? undefined : 0} data-first={first || undefined}
  onclick={(e) => !(e.target as Element).closest('button') && !disabled && open()}
  onkeydown={(e) => e.target === row && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open())}
>
  <span class="titles" class:disabled>{title}</span>
  <span class="chooser">{@render children()}</span>
</div>

<style>
  .adw-row:has(:global([aria-expanded='true'])) { background-color: color-mix(in srgb, currentColor 3%, transparent); }
  .disabled { filter: opacity(50%); }
  .chooser { flex: none; display: flex; }
</style>
