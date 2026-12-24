<svelte:options css="injected" />

<script lang="ts">
  // CcEntryFeedback: an icon and a small line of text under an entry.
  import Spinner from '../adw/Spinner.svelte';
  import wrong from '../document-viewer/icons/dialog-error-symbolic.svg?url';
  import { icon } from '../icons';

  let { kind, text }: { kind?: 'ok' | 'error' | 'info' | 'busy'; text: string } = $props();
  const picture = $derived(kind === 'error' ? wrong : icon(kind === 'ok' ? 'check-outlined-symbolic' : 'info-outline-symbolic'));
</script>

<div class={['feedback', kind]} role="status">
  {#if kind === 'busy'}<Spinner />{:else}<span class="sym" class:none={!kind} style:--icon={`url(${picture})`}></span>{/if}
  <span class="text">{text}</span>
</div>

<style>
  .feedback { display: flex; align-items: center; gap: 6px; min-height: 17px; margin-top: 12px; }
  .text { flex: 1; font-size: 82%; line-height: 17px; }
  .sym { flex: none; }
  .none { visibility: hidden; }
  .ok .sym { color: var(--adw-success); }
  .error .sym { color: var(--adw-destructive); }
</style>
