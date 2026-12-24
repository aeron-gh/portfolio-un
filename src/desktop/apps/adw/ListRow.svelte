<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import './adw.css';
  import externalLink from './assets/adw-external-link-symbolic.svg?url';

  // CcListRow: a row that opens something, with a dim label at its end.
  let { title, subtitle, value, arrow = true, external = false, dim = false, disabled = false, prefix, onactivate }: {
    title: string;
    subtitle?: string;
    value?: string;
    arrow?: boolean;
    /** It opens another program: a link icon in place of the arrow. */
    external?: boolean;
    /** The arrow has dim-label. */
    dim?: boolean;
    disabled?: boolean;
    prefix?: Snippet;
    onactivate?: () => void;
  } = $props();
</script>

<button class="adw-row activatable" {disabled} onclick={onactivate}>
  {#if prefix}<span class="prefix">{@render prefix()}</span>{/if}
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  {#if value}<span class="value">{value}</span>{/if}
  {#if arrow}<span class="sym" class:dim style:--icon={`url(${external ? externalLink : icon('go-next-symbolic')})`}></span>{/if}
</button>

<style>
  .prefix { flex: none; display: flex; margin-right: 6px; } /* 12px, with the row's gap */
  .dim { opacity: .55; }
  .value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .55; }
</style>
