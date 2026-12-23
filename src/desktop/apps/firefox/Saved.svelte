<svelte:options css="injected" />

<script lang="ts">
  // "Saved to bookmarks" or "Tab group saved", under the menu button for 3 seconds (browser.js ConfirmationHint)
  import { onMount } from 'svelte';
  import tick from './icons/success-animation.svg?url';
  import type { PanelProps } from './Panel.svelte';

  let { anchor, name, onclose }: PanelProps = $props();
  let el = $state<HTMLElement>();
  let at = $state({ left: 0, top: 0 });
  onMount(() => {
    el!.showPopover(); // the top layer: it reaches over the window's edge
    const r = anchor.querySelector('.box')!.getBoundingClientRect();
    at = { left: name === 'saved' ? Math.min(Math.round(r.left), innerWidth - el!.offsetWidth) : Math.round(r.right) - 1 - el!.offsetWidth, top: Math.round(r.bottom) };
    const timer = setTimeout(onclose, 3000);
    return () => clearTimeout(timer);
  });
</script>

<svelte:window onpointerdown={onclose} />

<div class="saved" popover="manual" role="alert" bind:this={el} style:left="{at.left}px" style:top="{at.top}px">
  <span class="tick" style:--i="url({tick})"></span>{name === 'saved' ? 'Saved to bookmarks' : 'Tab group saved'}
</div>

<style>
  .saved {
    position: fixed; inset: auto; display: flex; align-items: center; box-sizing: border-box; height: 38.3333px; margin: 0; padding: 0 14.6667px 0 11px;
    border: 1px solid transparent; border-radius: 24px; background: var(--accent) border-box; color: #fff; box-shadow: 0 0 4px hsl(0 0% 0% / .2);
    font: 14.6667px/18px var(--font); white-space: nowrap; animation: show 150ms cubic-bezier(.2, 0, 0, 1);
  }
  @keyframes show { from { opacity: 0; transform: translateY(-4px) scale(.96); } }
  /* 19 drawings of 16px side by side: the tick draws itself */
  .tick { width: 16px; height: 16px; margin-right: 11px; background: currentColor; mask: var(--i) -288px 0 / 304px 16px no-repeat; animation: tick 300ms steps(18) 60ms backwards; }
  @keyframes tick { from { mask-position: 0 0; } }
  @media (prefers-reduced-motion: reduce) { .saved, .tick { animation: none; } }
</style>
