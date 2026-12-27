<svelte:options css="injected" />

<script lang="ts">
  // GtkDialog with use-header-bar: Cancel, the title, and the button that does it.
  import type { Snippet } from 'svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';

  let { winId, title = '', action, width, disabled = false, onaction, children }: {
    winId: string;
    title?: string;
    action: string;
    /** The natural width of its button. */
    width: number;
    disabled?: boolean;
    /** The window closes after it. */
    onaction: () => void;
    children: Snippet;
  } = $props();
  const done = () => (onaction(), close(winId));
</script>

{#snippet start()}<button class="adw-button text" style:min-width="80px" onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet name()}<span class="name">{title}</span>{/snippet}
{#snippet end()}<button class="adw-button text suggested" style:min-width="{width}px" {disabled} onclick={done}>{action}</button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="gtk-dialog" onmousedown={keepFocus}>
  <HeaderBar controls={false} {start} title={name} {end} />
  {@render children()}
</div>

<style>
  .gtk-dialog { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  /* The page begins on the bar's last row, and its shadow shows where the page paints nothing. */
  .gtk-dialog > :global(.headerbar) { margin-bottom: -1px; box-shadow: inset 0 -1px var(--hb-shade), 0 1px color-mix(in srgb, var(--hb-shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--hb-shade) 50%, transparent); }
  .name { font-weight: bold; white-space: nowrap; }
</style>
