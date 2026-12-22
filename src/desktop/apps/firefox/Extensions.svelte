<svelte:options css="injected" />

<script lang="ts">
  // The Extensions button's panel with nothing installed (browser.xhtml #unified-extensions-view)
  import kit from './icons/extensions-kit.svg?url';
  import Panel, { type PanelProps } from './Panel.svelte';

  let { anchor, onclose }: PanelProps = $props();
</script>

<Panel {anchor} {onclose} width={29} views={{ main: { title: 'Extensions', body: main } }} />

{#snippet main()}
  <div class="empty">
    <img src={kit} alt="" />
    <h2>A few extensions go a long way</h2>
    <p>We’ve got recommendations to help you improve focus, privacy, and more.</p>
    <button class="btn" onclick={onclose}>Discover extensions</button>
  </div>
{/snippet}

<style>
  .empty { display: flex; flex-direction: column; line-height: 18px; }
  img { align-self: center; width: 329px; height: 162px; }
  h2, p { margin: 0 8px; padding: 8px; font-size: inherit; }
  h2 { font-weight: 600; }
  .btn { margin: 8px 16px; }
</style>
