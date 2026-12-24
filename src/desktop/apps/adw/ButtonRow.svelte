<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import './adw.css';

  // AdwButtonRow in a group with separate rows: a card of its own with a bold title in its middle.
  let { title, arrow = false, destructive = false, disabled = false, onactivate }: { title: string; arrow?: boolean; destructive?: boolean; disabled?: boolean; onactivate?: () => void } = $props();
</script>

<div class="adw-boxed-list">
  <button class="adw-row activatable" class:destructive {disabled} onclick={onactivate}>
    <span>{title}</span>
    {#if arrow}<span class="sym" style:--icon={`url(${icon('go-next-symbolic')})`}></span>{/if}
  </button>
</div>

<style>
  button { justify-content: center; min-height: 44px !important; font-weight: bold; }
  .destructive { color: var(--adw-destructive); }
</style>
