<script lang="ts">
  import type { Snippet } from 'svelte';
  import './adw.css';
  import Switch from './Switch.svelte';

  // AdwSwitchRow: the whole row is the switch.
  let { title, subtitle, checked, disabled = false, activatable = true, onchange, children }: {
    title: string;
    subtitle?: string;
    checked: boolean;
    disabled?: boolean;
    /** False: a click counts only on the switch. The keyboard still works on the row, which GTK's does not. */
    activatable?: boolean;
    onchange: (checked: boolean) => void;
    /** Below the texts and the switch. */
    children?: Snippet;
  } = $props();

  function onclick(e: MouseEvent) {
    const fromPointer = e.detail > 0;
    if (activatable || !fromPointer || (e.target as Element).closest('.switch')) onchange(!checked);
  }
</script>

<button class="adw-row" class:activatable role="switch" aria-checked={checked} aria-label={title} {disabled} {onclick}>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  <Switch {checked} />
  {@render children?.()}
</button>
