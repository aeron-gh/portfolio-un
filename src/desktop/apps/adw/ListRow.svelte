<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import './adw.css';

  // CcListRow: a row that opens something, with a dim label at its end.
  let { title, value, arrow = true, dim = false, disabled = false, prefix, onactivate }: {
    title: string;
    value?: string;
    arrow?: boolean;
    /** The arrow has dim-label. */
    dim?: boolean;
    disabled?: boolean;
    prefix?: Snippet;
    onactivate?: () => void;
  } = $props();
</script>

<button class="adw-row activatable" {disabled} onclick={onactivate}>
  {#if prefix}<span class="prefix">{@render prefix()}</span>{/if}
  <span class="titles">{title}</span>
  {#if value}<span class="value">{value}</span>{/if}
  {#if arrow}<span class="sym" class:dim style:--icon={`url(${icon('go-next-symbolic')})`}></span>{/if}
</button>

<style>
  .prefix { flex: none; display: flex; margin-right: 6px; } /* 12px, with the row's gap */
  .dim { opacity: .55; }
  .value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .55; }
</style>
