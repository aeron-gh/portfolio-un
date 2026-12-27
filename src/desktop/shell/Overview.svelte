<script lang="ts">
  import { onMount } from 'svelte';
  import AppGrid from './AppGrid.svelte';
  import SearchResults from './SearchResults.svelte';
  import clear from '../apps/icons/edit-clear-symbolic.svg?url';
  import find from '../apps/icons/edit-find-symbolic.svg?url';
  import { icon } from './panel-icons';
  import { openLayer, type Layer } from '../system/layers.svelte';
  import { session } from '../system/session.svelte';
  import { wallpaper } from '../system/wallpaper.svelte';
  import { moveToWorkspace, rootOf, switchWorkspace, visibleWins, workspaceCount } from '../wm/windows';
  import { besideDock, close, focus, wm } from '../wm/wm.svelte';
  import { owner } from './dock';
  import { openLocations } from './file-manager.svelte';
  import { cardGap, cardRect, pickerSlots, showThumbnails, thumbRect } from './overview';
  import { hideOverview, overview, slots } from './overview.svelte';
  import type { Env } from '../env';
  let layer: Layer | undefined;

  let { env }: { env: Env } = $props();
  let entry = $state<HTMLInputElement>();
  let results: { key: (e: KeyboardEvent) => boolean } | undefined = $state();
  let dragId: string | null = null;

  const count = $derived(workspaceCount(wm));
  const searching = $derived(overview.query.trim() !== ''); // spaces alone are no search
  const picking = $derived(overview.mode === 'windows' && !searching);
  const thumbs = $derived(picking && showThumbnails(count, !!wm.fixed));
  const area = $derived(besideDock());
  const card = $derived(cardRect(area, thumbs, wm.area));
  const wins = $derived(visibleWins(wm).filter((w) => !w.parent && (!overview.spread || owner(w, openLocations) === overview.spread)));
  const picture = $derived(wallpaper(env) ?? ''); // url() asks for nothing
  // The .ws-pic boxes show the whole screen's wallpaper, cut to the work area.
  const box = $derived(`left: ${area.x}px; top: ${area.y}px; width: ${area.w}px; height: ${area.h}px; --pic: url(${picture}); --wx: ${wm.area.x}; --wy: ${wm.area.y}`);
  const thumb = $derived(thumbRect(area, wm.area));
  const cx = $derived(card.x - area.x);
  const cy = $derived(card.y - area.y);
  const gap = $derived(cardGap(wm.area));
  const size = $derived(`width: ${card.w}px; height: ${card.h}px; --k: ${card.w / wm.area.w}`);

  // The real windows move into these slots (GNOME's window picker shows live windows).
  $effect(() => {
    const map = picking ? pickerSlots(wins.map((w) => ({ id: w.id, rect: { ...w.rect } })), card, wm.area) : {};
    // windowPreview.js: attached dialogs are drawn on their window's preview, scaled with it.
    for (const d of wm.wins) {
      const r = rootOf(wm, d);
      const s = d.parent && map[r.id];
      if (s) map[d.id] = { x: s.x + (d.rect.x - r.rect.x) * s.scale, y: s.y + (d.rect.y - r.rect.y) * s.scale, scale: s.scale };
    }
    slots.map = map;
  });

  onMount(() => {
    layer = openLayer();
    // searchController.js: the entry takes key focus only once typing starts. Until then nothing has it.
    if (overview.query) entry?.focus(); // keys typed while this code loaded already started the search
    else (document.activeElement as HTMLElement | null)?.blur();
    return () => {
      layer?.close();
      slots.map = {};
    };
  });

  function onkey(e: KeyboardEvent) {
    // Keys on the whole window: only while the Overview is the top layer of an unlocked session.
    if (!layer?.top() || session.state !== 'session') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (overview.folder) overview.folder = null;
      else if (overview.query) overview.query = '';
      else hideOverview();
      return;
    }
    if (searching && results?.key(e)) return e.preventDefault();
    // Type to search: printable keys go to the entry, unless an input (search, folder name) has focus.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !(document.activeElement instanceof HTMLInputElement)) entry?.focus();
  }

  function pick(id: string) {
    focus(id);
    hideOverview();
  }

  function drop(e: DragEvent, ws: number) {
    e.preventDefault();
    const id = e.dataTransfer?.getData('text/x-window') || dragId;
    dragId = null;
    if (id) moveToWorkspace(wm, id, ws);
  }
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="overview ov-back" role="presentation" style={box} onclick={(e) => e.target === e.currentTarget && hideOverview()}>
  {#if picking}
    <div class="ws-card ws-pic" style="translate: {cx}px {cy}px; {size}"></div>
    {#if wm.workspace > 0}
      <button
        class="ws-card ws-pic sliver prev"
        aria-label="Previous workspace"
        style="translate: {cx - card.w - gap}px {cy}px; {size}"
        onclick={() => switchWorkspace(wm, wm.workspace - 1)}
        ondragover={(e) => e.preventDefault()}
        ondrop={(e) => drop(e, wm.workspace - 1)}
      ></button>
    {/if}
    {#if wm.workspace < count - 1}
      <button
        class="ws-card ws-pic sliver next"
        aria-label="Next workspace"
        style="translate: {cx + card.w + gap}px {cy}px; {size}"
        onclick={() => switchWorkspace(wm, wm.workspace + 1)}
        ondragover={(e) => e.preventDefault()}
        ondrop={(e) => drop(e, wm.workspace + 1)}
      ></button>
    {/if}
  {/if}
</div>

<div class="ov-front" style={box}>
  <label class="search">
    <span class="sym" style:--icon={`url(${find})`}></span>
    <input
      class="search-entry"
      bind:this={entry}
      bind:value={overview.query}
      placeholder="Type to search"
      aria-label="Type to search"
    />
    {#if searching}
      <button class="clear" aria-label="Clear" tabindex="-1" onmousedown={(e) => e.preventDefault()} onclick={() => (overview.query = '')}><span class="sym" style:--icon={`url(${clear})`}></span></button>
    {/if}
  </label>

  {#if thumbs}
    <div class="ws-thumbs" style="left: {Math.floor((area.w - count * (thumb.w + 6) + 6) / 2)}px; top: {thumb.top}px">
      {#each { length: count } as _, i (i)}
        <button
          class="ws-thumb"
          class:current={i === wm.workspace}
          aria-label="Workspace {i + 1}"
          style="width: {thumb.w}px; height: {thumb.h}px"
          onclick={() => switchWorkspace(wm, i)}
          ondragover={(e) => e.preventDefault()}
          ondrop={(e) => drop(e, i)}
        >
          {#each wm.wins.filter((w) => w.workspace === i && !w.minimized) as w (w.id)}
            <span
              class="mini"
              style="left: {(w.rect.x - wm.area.x) * thumb.scale}px; top: {(w.rect.y - wm.area.y) * thumb.scale}px; width: {w.rect.w * thumb.scale}px; height: {w.rect.h * thumb.scale}px"
            ></span>
          {/each}
        </button>
      {/each}
    </div>
  {/if}

  {#if picking}
    {#each wins as w (w.id)}
      {@const s = slots.map[w.id]}
      {#if s}
        <div
          class="preview"
          role="button"
          tabindex="0"
          aria-label={w.title}
          data-preview={w.id}
          draggable="true"
          style="translate: {s.x - area.x}px {s.y - area.y}px; width: {w.rect.w * s.scale}px; height: {w.rect.h * s.scale}px"
          onclick={() => pick(w.id)}
          onkeydown={(e) => e.key === 'Enter' && pick(w.id)}
          ondragstart={(e) => {
            dragId = w.id;
            e.dataTransfer?.setData('text/x-window', w.id);
          }}
        >
          <!-- windowPreview.js _windowCanClose: not while a dialog is attached -->
          {#if !wm.wins.some((d) => d.parent === w.id)}
            <button
              class="window-close"
              aria-label="Close"
              onclick={(e) => {
                e.stopPropagation();
                close(w.id);
              }}
            >
              <span class="sym" style:--icon={`url(${icon('preview-close-symbolic')})`}></span>
            </button>
          {/if}
          <span class="window-caption">{w.title}</span>
        </div>
      {/if}
    {/each}
  {/if}

  {#if searching}
    <SearchResults bind:this={results} />
  {:else if overview.mode === 'apps'}
    <AppGrid />
  {/if}
</div>

<style>
  /* The Overview: #222222 behind a 30px-radius workspace card (compiled Yaru), fading in over 250ms. */
  .ov-back, .ov-front { position: fixed; animation: ov-in 250ms var(--ease) both; }
  .ov-back { z-index: 5; background: var(--overview-bg); box-shadow: 0 0 0 100px var(--overview-bg); overflow: hidden; } /* the shadow: behind the dock */
  .ov-front { z-index: 20; pointer-events: none; }
  .ov-front > :global(*) { pointer-events: auto; }
  .ws-card { position: absolute; left: 0; top: 0; border-radius: 30px; box-shadow: 0 4px 16px 4px rgb(0 0 0 / .05); }
  .sliver { scale: .94; } /* the other workspaces shrink around their centre */
  .overview :global(.ws-pic), .ov-front :global(.ws-pic) { overflow: hidden; }
  .overview :global(.ws-pic)::before, .ov-front :global(.ws-pic)::before {
    content: ''; position: absolute; left: calc(var(--wx) * var(--k) * -1px); top: calc(var(--wy) * var(--k) * -1px);
    width: calc(100vw * var(--k)); height: calc(100vh * var(--k)); background: var(--pic) center / cover;
  }
  /* 24em of content with St's padding outside it, centred and floored like a Clutter allocation. */
  .search {
    position: absolute; left: round(down, 50%, 1px); top: 12px; translate: -50% 0; box-sizing: content-box; width: 24em;
    display: flex; align-items: center; gap: 6px; padding: 9px; border-radius: 999px; background: var(--search-bg); color: rgb(242 242 242 / .7);
  }
  .search .sym { margin: 0 4px; } /* .search-entry-icon's padding */
  .clear { display: flex; }
  .search:hover { background: #454545; color: #f2f2f2; }
  .search:focus-within, .ov-front:has(:global(.search-results:focus-within)) .search { box-shadow: inset 0 0 0 2px var(--focus-ring); background: color-mix(in srgb, var(--focus-base) 5%, var(--search-bg)); color: #f2f2f2; }
  .search-entry { flex: 1; min-width: 0; padding: 0 0 0 2px; border: 0; outline: none; background: none; color: #f2f2f2; }
  .search-entry::placeholder { color: rgb(242 242 242 / .7); }
  .search-entry::selection { background: color-mix(in srgb, var(--accent) 30%, transparent); }
  .ws-thumbs { position: absolute; display: flex; gap: 6px; }
  /* .workspace-thumbnail: a plain box, with the accent's ring round the one in use. */
  .ws-thumb { position: relative; overflow: hidden; border-radius: 8px; background: #3c3c3c; }
  .ws-thumb.current { box-shadow: 0 0 0 3px var(--accent); }
  .mini { position: absolute; border-radius: 2px; background: var(--win-bg); box-shadow: 0 0 0 1px rgb(0 0 0 / .2); }
  .preview { position: absolute; left: 0; top: 0; border-radius: 12px; }
  .window-close {
    position: absolute; right: -16px; top: -16px; width: 32px; height: 32px; padding: 3px; display: grid; place-items: center;
    border: 2px solid transparent; border-radius: 999px; background: rgb(52 52 52 / .98); color: #f2f2f2;
    box-shadow: 0 2px 4px 0 rgb(0 0 0 / .05); opacity: 0; transition: opacity 150ms;
  }
  .window-caption {
    position: absolute; left: 50%; bottom: 0; translate: -50% 50%; max-width: 100%; padding: 6px 12px; border-radius: 999px;
    background: rgb(0 0 0 / .9); border: 1px solid rgb(255 255 255 / .1); color: #fff; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; opacity: 0; transition: opacity 150ms;
  }
  .preview:hover .window-close, .preview:hover .window-caption, .preview:focus-visible .window-close, .preview:focus-visible .window-caption { opacity: 1; }
  @keyframes ov-in { from { opacity: 0; } }
</style>
