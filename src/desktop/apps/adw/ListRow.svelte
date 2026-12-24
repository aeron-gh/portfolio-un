<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import './adw.css';

  // CcListRow: a row that opens something, with a dim label at its end.
  let { title, value, arrow = true, disabled = false, prefix, onactivate }: {
    title: string;
    value?: string;
    arrow?: boolean;
    disabled?: boolean;
    prefix?: Snippet;
    onactivate?: () => void;
  } = $props();
</script>

<button class="adw-row activatable" {disabled} onclick={onactivate}>
  {#if prefix}<span class="prefix">{@render prefix()}</span>{/if}
  <span class="titles">{title}</span>
  {#if value}<span class="value">{value}</span>{/if}
  {#if arrow}<span class="sym" style:--icon={`url(${icon('go-next-symbolic')})`}></span>{/if}
</button>

<style>
  .prefix { flex: none; display: flex; margin-right: 6px; } /* 12px, with the row's gap */
  .value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .55; }
</style>
