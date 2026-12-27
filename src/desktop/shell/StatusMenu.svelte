<svelte:options css="injected" />

<script lang="ts">
  // A button of the top bar with a popup menu (panelMenu.js, Button).
  import { onDestroy, type Snippet } from 'svelte';
  import type { MenuItem } from './menu';
  import { closePanel, hoverPanel, panel, togglePanel, type PanelMenu } from './panel.svelte';
  import PopupMenu from './PopupMenu.svelte';

  let { name, label, items, onactivate, children }: {
    name: PanelMenu;
    label: string;
    items: MenuItem[];
    onactivate: (id: string) => void;
    children: Snippet;
  } = $props();
  let button = $state<HTMLElement>();
  const open = $derived(panel.open === name && !button?.closest('[inert]')); // the lock screen has a second one
  const close = () => open && closePanel();
  onDestroy(close);

  /** With the button's 3px see-through border, as the Shell counts it. */
  function anchor() {
    const r = button!.getBoundingClientRect();
    return new DOMRect(r.x - 3, r.y - 3, r.width + 6, r.height + 6);
  }

  /** Left and Right open the menu of the button beside this one. */
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const all = [...button!.closest('.panel')!.querySelectorAll<HTMLElement>('[data-panel-button]')];
    const to = all[all.indexOf(button!) + (e.key === 'ArrowLeft' ? -1 : 1)];
    if (to) panel.open = to.dataset.panelButton as PanelMenu;
  }
</script>

<button
  class="status"
  class:checked={open}
  aria-label={label}
  aria-expanded={open}
  data-panel-button={name}
  bind:this={button}
  onclick={() => togglePanel(name)}
  onpointerenter={(e) => hoverPanel(name, e)}
>{@render children()}</button>
{#if open}
  <div role="presentation" {onkeydown}><PopupMenu {items} anchor={anchor()} {label} {onactivate} onclose={close} /></div>
{/if}

<style>
  button { margin-right: 6px; }
</style>
