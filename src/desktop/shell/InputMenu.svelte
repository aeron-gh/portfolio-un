<svelte:options css="injected" />

<script lang="ts" module>
  import smallNumbers from './fonts/ubuntu-sans-small-numbers.woff2?url';
  // en₁, en₂: the site's file of Ubuntu Sans leaves these numbers out. The browser asks for this one when it draws them.
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ubuntu').split(',')[0].replace(/["']/g, '').trim();
  document.fonts.add(new FontFace(family, `url(${smallNumbers})`, { weight: '100 800', unicodeRange: 'U+2081-2089' }));
</script>

<script lang="ts">
  // The top bar's keyboard layout button and its menu (status/keyboard.js, InputSourceIndicator).
  import { onDestroy, untrack } from 'svelte';
  import { appById, isAvailable } from '../apps/registry';
  import { launch } from '../wm/wm.svelte';
  import { current, followWindow, sources, use, windowInUse } from './input-sources.svelte';
  import type { MenuItem } from './menu';
  import { hideOverview } from './overview.svelte';
  import { closePanel, hoverPanel, panel, togglePanel } from './panel.svelte';
  import PopupMenu from './PopupMenu.svelte';

  const all = sources(); // it is made anew when the list changes
  const first = current();
  const open = $derived(panel.open === 'keyboard');
  const now = $derived(current());
  let button = $state<HTMLElement>();

  $effect(() => {
    windowInUse();
    untrack(followWindow);
  });
  onDestroy(() => panel.open === 'keyboard' && closePanel());

  const items: MenuItem[] = $derived([
    ...all.map((s): MenuItem => ({ kind: 'item', id: s.id, label: s.name, hint: s.short, ornament: s.id === now ? 'dot' : 'no-dot' })),
    { kind: 'separator' },
    // ponytail: this opens another program, Tecla, which is not built
    { kind: 'item', id: '/layout', label: 'Show Keyboard Layout' },
    { kind: 'item', id: '/settings', label: 'Keyboard Settings' },
  ]);

  function activate(id: string) {
    if (!id.startsWith('/')) return use(id);
    hideOverview();
    if (id === '/settings' && isAvailable(appById('settings'))) void launch('settings', { page: 'keyboard' });
  }

  /** With the button's 3px see-through border, as the Shell counts it. */
  function anchor() {
    const r = button!.getBoundingClientRect();
    return new DOMRect(r.x - 3, r.y - 3, r.width + 6, r.height + 6);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    panel.open = e.key === 'ArrowLeft' ? 'date-menu' : 'quick-settings';
  }
</script>

<button
  class="status"
  class:checked={open}
  aria-label="Keyboard"
  aria-expanded={open}
  data-panel-button="keyboard"
  bind:this={button}
  onclick={() => togglePanel('keyboard')}
  onpointerenter={(e) => hoverPanel('keyboard', e)}
>
  <span class="names">
    <span class="now">{all.find((s) => s.id === now)?.short}</span>
    {#each all as s (s.id)}<span class="wide" class:first={s.id === first} aria-hidden="true">{s.short}</span>{/each}
  </span>
</button>
{#if open}
  <div role="presentation" {onkeydown}>
    <PopupMenu {items} anchor={anchor()} label="Keyboard" onactivate={activate} onclose={() => panel.open === 'keyboard' && closePanel()} />
  </div>
{/if}

<style>
  button { margin-right: 6px; }
  .names { display: grid; justify-items: center; height: 18px; margin: 0 4px; }
  .now { position: relative; left: -.25px; } /* half a pixel is rounded down */
  .names > * { grid-area: 1 / 1; }
  /* The widest name sets the width. The Shell measures those not shown yet in its fallback font, which is wider. */
  .wide { visibility: hidden; font-size: 17px; }
  .wide.first { font-size: inherit; }
</style>
