<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import './adw.css';

  // AdwActionRow with a GtkCheckButton of a group before its title.
  let { title, subtitle, checked, disabled = false, onselect, children }: {
    title: string;
    subtitle?: string;
    checked: boolean;
    disabled?: boolean;
    onselect: () => void;
    /** Below the texts. */
    children?: Snippet;
  } = $props();
</script>

<button class="adw-row activatable" role="radio" aria-checked={checked} aria-label={title} {disabled} onclick={onselect}>
  <span class="radio" class:checked></span>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  {@render children?.()}
</button>

<style>
  /* checkbutton: 3px around a 20px radio, then the 12px after a row's prefixes (6px of it is the row's own gap). */
  .radio { flex: none; width: 20px; height: 20px; margin: 0 9px 0 3px; border-radius: 50%; box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 15%, transparent); transition: background 200ms var(--ease), box-shadow 200ms var(--ease); }
  .radio:hover { box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 20%, transparent); }
  .radio:active { background-color: color-mix(in srgb, currentColor 25%, transparent); box-shadow: none; }
  .checked, .checked:hover { background: radial-gradient(circle, white 3.5px, var(--accent) 4.2px); box-shadow: none; } /* bullet-symbolic */
</style>
