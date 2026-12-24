<svelte:options css="injected" />

<script lang="ts">
  // GtkLinkButton with telemetry.css, which takes a button's room away: a line of its own under a list.
  import { openUrl } from '../web';

  let { text, url }: { text: string; url: string } = $props();
</script>

<button onclick={() => openUrl(url)}>{text}</button>

<style>
  button { align-self: start; margin-top: 2px; line-height: 21px; color: var(--adw-link); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
</style>
