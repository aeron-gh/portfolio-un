<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import tick from './assets/check-symbolic.svg?url';
  import './adw.css';
  import Radio from './Radio.svelte';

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
  <span class="mark"><Radio {checked} tick={check ? tick : undefined} /></span>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  {@render children?.()}
</button>

<style>
  /* checkbutton: 3px around a 20px radio, then the 12px after a row's prefixes (6px of it is the row's own gap). */
  .mark { flex: none; display: flex; margin: 0 9px 0 3px; }
</style>
