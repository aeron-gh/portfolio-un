<svelte:options css="injected" />

<script lang="ts">
  // The button of a file to choose, as the VPN plugins and libnma draw it.
  import open from '../icons/document-open-symbolic.svg?url';

  let { label, wrong = false, disabled = false, title }: { label: string; wrong?: boolean; disabled?: boolean; title?: string } = $props();
</script>

<!-- ponytail: there are no keys or certificates to choose, so GTK's file window is not opened -->
<button class="adw-button file" class:wrong aria-label={label} {title} {disabled}><span>(None)</span><span class="sym" style:--icon={`url(${open})`}></span></button>

<style>
  .file { display: flex; justify-content: space-between; min-width: 0; padding: 5px 10px; }
  .wrong { color: var(--adw-destructive); }
</style>
