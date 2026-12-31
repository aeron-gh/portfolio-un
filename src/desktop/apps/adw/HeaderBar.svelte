<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import { useWindow } from '../../wm/window-context';
  import { close, minimize, toggleMaximize } from '../../wm/wm.svelte';
  import './focus-ring';
  import { centre } from './center-layout';

  // AdwHeaderBar: the app's own controls at the start and the end, a centred title, then the window buttons.
  // Dragging it moves the window and a double-click maximises, as on any GTK header bar.
  // flat: the header of an AdwToolbarView, which has no background or edge of its own (most libadwaita apps).
  // controls: the window buttons; in a split view only the pane at the window's edge has them.
  // natural: the title's natural width. GtkCenterLayout shrinks it to fit, centred where it can be.
  let { start, title, end, flat = false, controls = true, natural }: {
    start?: Snippet;
    title?: Snippet;
    end?: Snippet;
    flat?: boolean;
    controls?: boolean;
    natural?: number;
  } = $props();

  const w = useWindow();
  const maximized = $derived(w.win.state === 'maximized');
  let startWidth = $state(0);
  let endWidth = $state(0);
  let boxWidth = $state(0);
  const columns = $derived.by(() => {
    if (natural === undefined) return undefined;
    // 6px of padding each side, and a side that is not empty keeps a 6px margin toward the title.
    const side = (width: number) => width && width + 6;
    const { pos, width } = centre(boxWidth - 12, side(startWidth), side(endWidth), natural);
    return `${pos}px ${width}px minmax(0, 1fr)`;
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header class="headerbar" class:flat class:fill={!!columns} style:grid-template-columns={columns} bind:clientWidth={boxWidth} onpointerdown={w.startMove} ondblclick={(e) => !(e.target as Element).closest('button') && toggleMaximize(w.win.id)}>
  <div class="start" bind:clientWidth={startWidth}>{@render start?.()}</div>
  <div class="title-box">
    {#if title}{@render title()}{:else}<span class="title">{w.win.title}</span>{/if}
  </div>
  <div class="end" bind:clientWidth={endWidth}>
    {@render end?.()}
    {#if controls}<div class="controls"><!-- tabindex: no window button takes the focus in GTK -->
      <!-- gtkwindowcontrols.c: only a "sovereign" window (not modal, no parent) gets minimise and maximise -->
      {#if !w.win.parent}
        <button tabindex="-1" aria-label="Minimize" onclick={() => minimize(w.win.id)}>
          <span class="ctl"><span class="sym" style:--icon={`url(${icon('window-minimize-symbolic')})`}></span></span>
        </button>
        <button tabindex="-1" aria-label={maximized ? 'Restore' : 'Maximize'} onclick={() => toggleMaximize(w.win.id)}>
          <span class="ctl"><span class="sym" style:--icon={`url(${icon(maximized ? 'window-restore-symbolic' : 'window-maximize-symbolic')})`}></span></span>
        </button>
      {/if}
      <button tabindex="-1" aria-label="Close" onclick={() => close(w.win.id)}>
        <span class="ctl"><span class="sym" style:--icon={`url(${icon('window-close-symbolic')})`}></span></span>
      </button>
    </div>{/if}
  </div>
</header>

<style>
  /* libadwaita 1.9: headerbar, headerbar > windowhandle > box (and its .start / .end), windowcontrols. */
  .headerbar {
    flex: none; min-height: 47px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 6px 6px 7px; /* 7px at the sides, less the bar's margin of -1px */
    background: var(--hb-bg); box-shadow: inset 0 -1px var(--hb-shade); transition: background-color 200ms ease-out;
  }
  :global(.window.backdrop) .headerbar { background: var(--win-bg); }
  /* toolbarview > .top-bar headerbar, and its box's padding-bottom. */
  .headerbar.flat, :global(.window.backdrop) .headerbar.flat { min-height: 46px; padding-bottom: 6px; background: none; box-shadow: none; transition: none; }
  .fill .start, .fill .end { width: max-content; margin: 0; }
  .fill .end { justify-self: end; }
  .headerbar > * { transition: opacity 200ms ease-out; }
  :global(.window.backdrop) .headerbar > * { opacity: .5; }
  .start, .end { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .start { margin-right: 6px; }
  .end { margin-left: 6px; justify-content: flex-end; }
  .title-box { min-width: 0; }
  .title { display: block; padding: 0 12px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .controls { display: flex; gap: 3px; }
  .controls button { min-width: 24px; padding: 5px; display: grid; place-items: center; }
  .ctl {
    display: grid; place-items: center; width: 24px; height: 24px; border-radius: 100%;
    background: color-mix(in srgb, currentColor 10%, transparent); /* the inset ring is high-contrast only */
    transition: background 200ms var(--ease), box-shadow 200ms var(--ease);
  }
  .controls button:hover .ctl { background: color-mix(in srgb, currentColor 15%, transparent); }
  .controls button:active .ctl { background: color-mix(in srgb, currentColor 30%, transparent); }
</style>
