<svelte:options css="injected" />

<script lang="ts" module>
  import smallNumbers from './fonts/ubuntu-sans-small-numbers.woff2?url';
  // en₁, en₂: the site's file of Ubuntu Sans leaves these numbers out. The browser asks for this one when it draws them.
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ubuntu').split(',')[0].replace(/["']/g, '').trim();
  document.fonts.add(new FontFace(family, `url(${smallNumbers})`, { weight: '100 800', unicodeRange: 'U+2081-2089' }));
</script>

<script lang="ts">
  // The top bar's keyboard layout button and its menu (status/keyboard.js, InputSourceIndicator).
  import { untrack } from 'svelte';
  import { launch } from '../wm/wm.svelte';
  import { current, followWindow, sources, use, windowInUse } from './input-sources.svelte';
  import type { MenuItem } from './menu';
  import { hideOverview } from './overview.svelte';
  import { session } from '../system/session.svelte';
  import StatusMenu from './StatusMenu.svelte';

  const all = sources(); // it is made anew when the list changes
  const first = current();
  const now = $derived(current());

  $effect(() => {
    windowInUse();
    untrack(followWindow);
  });

  const more: MenuItem[] = [
    { kind: 'separator' },
    // ponytail: this opens another program, Tecla, which is not built
    { kind: 'item', id: '/layout', label: 'Show Keyboard Layout' },
    { kind: 'item', id: '/settings', label: 'Keyboard Settings' },
  ];
  const items: MenuItem[] = $derived([
    ...all.map((s): MenuItem => ({ kind: 'item', id: s.id, label: s.name, hint: s.short, ornament: s.id === now ? 'dot' : 'no-dot' })),
    ...(session.state === 'session' ? more : []),
  ]);

  function activate(id: string) {
    if (!id.startsWith('/')) return use(id);
    hideOverview();
    if (id === '/settings') void launch('settings', { page: 'keyboard' });
  }
</script>

<StatusMenu name="keyboard" label="Keyboard" {items} onactivate={activate}>
  <span class="names">
    <span class="now">{all.find((s) => s.id === now)?.short}</span>
    {#each all as s (s.id)}<span class="wide" class:first={s.id === first} aria-hidden="true">{s.short}</span>{/each}
  </span>
</StatusMenu>

<style>
  .names { display: grid; justify-items: center; height: 18px; margin: 0 4px; }
  .now { position: relative; left: -.25px; } /* half a pixel is rounded down */
  .names > * { grid-area: 1 / 1; }
  /* The widest name sets the width. The Shell measures those not shown yet in its fallback font, which is wider. */
  .wide { visibility: hidden; font-size: 17px; }
  .wide.first { font-size: inherit; }
</style>
