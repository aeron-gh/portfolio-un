<script lang="ts">
  // The Shell's modal window: a dark screen, a title, a text and buttons (modalDialog.js and dialog.js).
  import { onMount, type Snippet } from 'svelte';
  import { openLayer, type Layer } from '../system/layers.svelte';
  import { trapFocus } from './focus-trap';

  type Button = { label: string; disabled?: boolean; action: () => void };
  let { title, description, width, role = 'dialog', buttons, oncancel, children }: {
    title?: string;
    description: string;
    /** The room for the content, in em. */
    width: number;
    role?: 'dialog' | 'alertdialog';
    buttons: Button[];
    oncancel: () => void;
    children?: Snippet;
  } = $props();
  let layer: Layer | undefined;
  let box = $state<HTMLElement>();
  const before = document.activeElement as HTMLElement | null;

  onMount(() => {
    layer = openLayer();
    (box!.querySelector<HTMLElement>('input') ?? box!.querySelector<HTMLElement>('.buttons button'))!.focus(); // dialog.js: else the first button
    return () => {
      layer?.close();
      if (before?.isConnected) before.focus();
    };
  });

  // On the window, so Esc works wherever focus went (a click on the dark background leaves it on the page).
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !layer?.top()) return;
    e.preventDefault();
    e.stopPropagation();
    oncancel();
  }
</script>

<svelte:window {onkeydown} />

<div class="lightbox" role="presentation">
  <div bind:this={box} class="modal-dialog" style:width="{width}em" {role} aria-modal="true" aria-labelledby={title ? 'modal-title' : 'modal-text'} aria-describedby="modal-text" use:trapFocus>
    <div class="content">
      {#if title}<h2 id="modal-title">{title}</h2>{/if}
      <p id="modal-text">{description}</p>
      {@render children?.()}
    </div>
    <div class="buttons">
      {#each buttons as b (b.label)}<button disabled={b.disabled} onclick={b.action}>{b.label}</button>{/each}
    </div>
  </div>
</div>

<style>
  /* lightbox.js with radialEffect: black, alpha 1 − mix(1, 0.3, t) × 0.5 from the centre (0.5) to the corners (0.85). */
  .lightbox {
    position: fixed; inset: 0; z-index: 500; display: grid; place-items: center; padding: 0 .5px .5px 0; /* half a pixel left over goes up, as in St */
    background: radial-gradient(farthest-corner, rgb(0 0 0 / .5), rgb(0 0 0 / .85));
    animation: modal-in 100ms var(--ease) both;
  }
  /* .modal-dialog in the compiled Yaru shell CSS. */
  .modal-dialog {
    display: grid; gap: 18px; box-sizing: content-box; padding: 24px; border-radius: 18px; /* St adds padding outside */
    background: var(--modal-bg); color: var(--pop-fg); box-shadow: 0 12px 8px 12px rgb(0 0 0 / .03);
  }
  .content { display: grid; gap: 18px; padding-top: 12px; text-align: center; }
  h2 { margin: 0; font-size: 1.364em; font-weight: 550; }
  p { margin: 0; }
  .buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-top: 6px; }
  .buttons button { --bg: color-mix(in srgb, var(--pop-fg) 10%, transparent); padding: 12px; border-radius: 12px; font-weight: bold; background: var(--bg); }
  .buttons button:disabled { --bg: color-mix(in srgb, var(--pop-fg) 9%, transparent); color: color-mix(in srgb, var(--pop-fg) 40%, transparent); }
  :global(:root[data-style='dark']) .buttons button:disabled { --bg: color-mix(in srgb, var(--pop-fg) 5%, transparent); color: color-mix(in srgb, var(--pop-fg) 50%, transparent); }
  .buttons button:enabled:hover { --bg: color-mix(in srgb, var(--pop-fg) 13%, transparent); }
  .buttons button:enabled:active { --bg: color-mix(in srgb, var(--pop-fg) 16%, transparent); }
  .buttons button:enabled:active:hover { --bg: color-mix(in srgb, var(--pop-fg) 19%, transparent); }
  /* St shows focus however it got there, and the dialog focuses Cancel, so the ring shows on open. */
  .buttons button:focus { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); background: color-mix(in srgb, var(--focus-base) 5%, var(--bg)); }
  @keyframes modal-in { from { opacity: 0; } }
</style>
