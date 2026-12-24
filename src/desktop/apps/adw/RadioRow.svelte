<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import tick from './assets/check-symbolic.svg?url';
  import './adw.css';

  // AdwActionRow with a GtkCheckButton before its title: one of a group, or with `check` a box of its own.
  let { title, subtitle, checked, check = false, disabled = false, onselect, children }: {
    title: string;
    subtitle?: string;
    checked: boolean;
    check?: boolean;
    disabled?: boolean;
    onselect: () => void;
    /** Below the texts. */
    children?: Snippet;
  } = $props();
</script>

<button class="adw-row activatable" role={check ? 'checkbox' : 'radio'} aria-checked={checked} aria-label={title} {disabled} onclick={onselect}>
  <span class="radio" class:check class:checked style:--tick={check ? `url(${tick})` : undefined}></span>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  {@render children?.()}
</button>

<style>
  /* checkbutton: 3px around a 20px radio, then the 12px after a row's prefixes (6px of it is the row's own gap). */
  .radio { flex: none; width: 20px; height: 20px; margin: 0 9px 0 3px; border-radius: 50%; box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 15%, transparent); transition: background 200ms var(--ease), box-shadow 200ms var(--ease); }
  .radio:hover { box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 20%, transparent); }
  .radio:active { background-color: color-mix(in srgb, currentColor 25%, transparent); box-shadow: none; }
  .checked, .checked:hover { background: radial-gradient(circle, white 3.5px, var(--accent) 4.2px); box-shadow: none; } /* bullet-symbolic */
  .check { border-radius: 6px; }
  .check.checked, .check.checked:hover { background: var(--accent); }
  .check.checked::before { content: ''; display: block; height: 100%; background: white; mask: var(--tick) center / 14px no-repeat; }
</style>
