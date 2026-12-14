<script lang="ts">
  import { tick } from 'svelte';
  import { appById, availableApps, type AppId } from '../apps/registry';
  import { icon } from '../icons';
  import { safeStorage } from '../system/settings';
  import { currentStyle } from '../system/settings.svelte';
  import { switchWorkspace, workspaceCount } from '../wm/windows';
  import { launch, wm } from '../wm/wm.svelte';
  import { FOLDER_NAME_KEY, folderName, gridLayout, loadOrder, moveTile, pages, saveOrder, tiles, type GridTile } from './app-grid';
  import { hideOverview, overview, showOverview } from './overview.svelte';
  import { dock } from './pins.svelte';
  import type { Env } from '../env';

  let { env }: { env: Env } = $props();
  const store = safeStorage();
  let order = $state(loadOrder(store));
  let page = $state(0);
  let dragging: string | null = null;
  let lastWheel = 0;

  const count = $derived(workspaceCount(wm));
  // overviewControls.js: the workspaces at the top, the grid box in the room left below them.
  const prevW = $derived(Math.round(wm.area.w * 0.15)); // SMALL_WORKSPACE_RATIO
  const prevH = $derived(Math.round(wm.area.h * 0.15));
  const gridH = $derived(Math.max(0, wm.area.h - 75 - prevH - 42)); // workspaces 75px down, 21px spacing above and below
  const shape = $derived(gridLayout(wm.area.w, gridH));
  const all = $derived(tiles(availableApps().filter((a) => !dock.pins.includes(a.id)), order));
  const paged = $derived(pages(all, shape.cols * shape.rows));
  const wallpaper = $derived(currentStyle() === 'dark' ? env.wallpaperDark : env.wallpaperLight);
  const folder = $derived(all.find((t): t is Extract<GridTile, { kind: 'folder' }> => t.kind === 'folder' && t.id === overview.folder));
  let name = $state(folderName(store));
  let editing = $state(false);
  let draft = $state('');
  let pencil = $state<HTMLButtonElement>();
  let entry = $state<HTMLInputElement>();

  // appDisplay.js: the pencil toggles a name entry, and Enter, toggling off or closing saves it.
  function rename(on: boolean) {
    if (on) draft = name;
    else if (draft.trim() && draft.trim() !== name) {
      name = draft.trim();
      try {
        store?.setItem(FOLDER_NAME_KEY, name);
      } catch {
        /* storage full or blocked: the name lasts this visit */
      }
    }
    editing = on;
    if (!on) tick().then(() => pencil?.focus()); // navigate_focus: back to the pencil
  }
  $effect(() => {
    if (!folder && editing) rename(false);
  });
  // GNOME gives the pencil key focus when the folder opens, so its ring shows.
  $effect(() => {
    if (folder) pencil?.focus();
  });
  $effect(() => {
    if (editing) entry?.focus();
  });

  function open(t: GridTile) {
    if (t.kind === 'folder') {
      overview.folder = t.id;
      return;
    }
    run(t.id);
  }

  function run(id: AppId) {
    launch(id);
    hideOverview();
  }

  function drop(target: string) {
    if (!dragging || dragging === target) return;
    const ids = all.map((t) => t.id);
    order = moveTile(ids, dragging, ids.indexOf(target));
    saveOrder(store, order);
    dragging = null;
  }

  function onwheel(e: WheelEvent) {
    const now = performance.now();
    if (now - lastWheel < 400 || e.deltaY === 0) return;
    lastWheel = now;
    page = Math.min(paged.length - 1, Math.max(0, page + (e.deltaY > 0 ? 1 : -1)));
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="app-grid" role="presentation" onclick={(e) => e.target === e.currentTarget && hideOverview()}>
  <!-- Clutter snaps boxes to whole pixels, so the centred row starts on one too. -->
  <div class="ws-previews" style:margin-left="{Math.floor((wm.area.w - count * prevW - (count - 1) * 24) / 2)}px">
    {#each { length: count } as _, i (i)}
      <button
        class="ws-preview"
        class:current={i === wm.workspace}
        aria-label="Workspace {i + 1}"
        style="width: {prevW}px; height: {prevH}px; background-image: url({wallpaper})"
        onclick={() => {
          switchWorkspace(wm, i);
          showOverview('windows');
        }}
      ></button>
    {/each}
  </div>
  <div class="viewport" style:width="{wm.area.w}px" style:height="{gridH}px" {onwheel}>
    <div class="pages" style:translate="{-page * 100}% 0">
      {#each paged as list, p (p)}
        <div class="page" style="grid-template-columns: repeat({shape.cols}, {shape.tile}px); grid-auto-rows: {shape.tile}px; gap: {shape.gapY}px {shape.gapX}px; padding: {Math.floor(shape.top)}px 0 0 {Math.floor(shape.left)}px">
          {#each list as t (t.id)}
            <button
              class="overview-tile"
              class:folder={t.kind === 'folder'}
              data-tile={t.id}
              draggable="true"
              ondragstart={() => (dragging = t.id)}
              ondragend={() => (dragging = null)}
              ondragover={(e) => e.preventDefault()}
              ondrop={(e) => {
                e.preventDefault();
                drop(t.id);
              }}
              onclick={() => open(t)}
            >
              {#if t.kind === 'app'}
                <img src={icon(appById(t.id).icon)} alt="" width={shape.icon} height={shape.icon} draggable="false" />
              {:else}
                <!-- FOLDER_SUBICON_FRACTION: 0.4 of the icon, in a 2 × 2 grid -->
                <span class="folder-icon" style="width: {shape.icon}px; height: {shape.icon}px; --sub: {Math.floor(shape.icon * 0.4)}px; --inset: {Math.floor((shape.icon / 2 - Math.floor(shape.icon * 0.4)) / 2)}px">
                  {#each t.apps.slice(0, 4) as a (a)}<img src={icon(appById(a).icon)} alt="" draggable="false" />{/each}
                </span>
              {/if}
              <span class="tile-label">{t.kind === 'app' ? appById(t.id).name : name}</span>
            </button>
          {/each}
        </div>
      {/each}
    </div>
  </div>
  {#if paged.length > 1}
    <div class="page-indicator">
      {#each paged as _, p (p)}
        <button class="dot" class:active={p === page} aria-label="Page {p + 1}" onclick={() => (page = p)}></button>
      {/each}
    </div>
  {/if}
</div>

{#if folder}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="folder-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && (overview.folder = null)}>
    <!-- Centred on the monitor, not the work area. -->
    <div class="app-folder-dialog" role="dialog" aria-label={name} style:translate="{-wm.area.x / 2}px 0">
      <div class="folder-name">
        {#if editing}
          <input
            class="folder-name-entry"
            aria-label="Folder name"
            bind:value={draft}
            bind:this={entry}
            onfocus={(e) => e.currentTarget.select()}
            onkeydown={(e) => e.key === 'Enter' && rename(false)}
          />
        {:else}
          <h2>{name}</h2>
        {/if}
        <button class="icon-button" aria-label="Rename" aria-pressed={editing} bind:this={pencil} onclick={() => rename(!editing)}>
          <span class="sym" style:--icon={`url(${icon('document-edit-symbolic')})`}></span>
        </button>
      </div>
      <div class="folder-grid">
        {#each folder.apps as a (a)}
          <button class="overview-tile" data-tile={a} onclick={() => run(a)}>
            <img src={icon(appById(a).icon)} alt="" width="64" height="64" draggable="false" />
            <span class="tile-label">{appById(a).name}</span>
          </button>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .app-grid { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding-top: 75px; gap: 21px; color: #f2f2f2; }
  /* Square, with no outline. */
  .ws-previews { display: flex; gap: 24px; align-self: start; }
  .ws-preview { background: center / cover; box-shadow: 0 4px 16px 4px rgb(0 0 0 / .05); }
  .ws-preview:not(.current) { scale: .94; } /* the other workspaces shrink around their centre */
  .viewport { overflow: hidden; }
  .pages { display: flex; transition: translate 400ms var(--ease); }
  .page { flex: none; width: 100%; display: grid; align-content: start; }
  .overview-tile { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: start; gap: 6px; padding: 12px; border-radius: 24px; min-width: 0; }
  .overview-tile:hover { background: #343434; }
  .overview-tile:active { background: #393939; }
  .overview-tile:focus-visible { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 80%, transparent); }
  .tile-label { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* .app-folder: st-mix(#f2f2f2, #222222, 12%) in Yaru. */
  .overview-tile.folder { background: #3a3a3a; }
  .overview-tile.folder:hover { background: #444; } /* 4% lighter */
  .overview-tile.folder:active { background: #515151; } /* 9% lighter */
  :global(:root[data-style='dark']) .overview-tile.folder { background: #343434; } /* 9% in Yaru-dark */
  :global(:root[data-style='dark']) .overview-tile.folder:hover { background: #3e3e3e; }
  :global(:root[data-style='dark']) .overview-tile.folder:active { background: #4b4b4b; }
  .folder-icon { display: grid; grid-template: 1fr 1fr / 1fr 1fr; }
  .folder-icon img { width: var(--sub); height: var(--sub); margin: var(--inset); }
  .page-indicator { display: flex; padding: 6px 12px 0; }
  .dot { width: 22px; height: 22px; display: grid; place-items: center; }
  .dot::after { content: ''; width: 10px; height: 10px; border-radius: 999px; background: #f2f2f2; opacity: .5; scale: .667; transition: opacity 200ms, scale 200ms; }
  .dot.active::after, .dot:hover::after { opacity: 1; }
  .dot.active::after { scale: 1; }
  /* DIALOG_SHADE_NORMAL: black at 204/255, faded in over FOLDER_DIALOG_ANIMATION_TIME. */
  .folder-backdrop { position: absolute; inset: 0; display: grid; place-items: center; z-index: 2; background: rgb(0 0 0 / .8); animation: shade-in 200ms both; }
  /* appDisplay.js sizes it 550 × 550, whatever Yaru says. */
  .app-folder-dialog {
    width: 550px; height: 550px; padding: 0 1px; border-radius: 64px; background: #373737; color: #f2f2f2; box-shadow: inset 0 0 0 1px rgb(242 242 242 / .1);
    display: grid; grid-template-rows: 75px 1fr; animation: folder-in 200ms var(--ease) both;
  }
  /* A 51px row under 24px of padding: an empty 40px cell, the name, the 40px pencil. */
  .folder-name { padding: 24px 36px 0; display: grid; grid-template-columns: 40px 1fr 40px; align-items: start; justify-items: center; }
  .folder-name h2, .folder-name-entry { grid-column: 2; font-size: 1.818em; font-weight: 550; line-height: 33px; } /* 550: what the shell draws */
  .folder-name h2 { margin: 9px 0 0; }
  .folder-name-entry {
    width: calc(12em + 18px); padding: 9px; border: 0; border-radius: 8px; text-align: center; font-family: inherit; outline: none;
    background: color-mix(in srgb, var(--accent) 5%, #3b3b3b); color: #f2f2f2;
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 80%, transparent); animation: fade-in 300ms both;
  }
  /* .app-folder-dialog .icon-button: st-mix(#f2f2f2, #373737, 12%). */
  .icon-button { grid-column: 3; width: 40px; height: 40px; margin-top: 5px; display: grid; place-items: center; border-radius: 999px; background: #4d4d4d; color: #f2f2f2; }
  .icon-button:hover { background: #575757; } /* 4% lighter */
  .icon-button:active { background: #646464; } /* 9% lighter */
  .icon-button:focus { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 80%, transparent); }
  .icon-button .sym { width: 16px; height: 16px; }
  @keyframes fade-in { from { opacity: 0; } }
  /* A 3 × 3 FolderGrid of 112px tiles, 32px apart, centred: the first tile sits at 74, 37. */
  .folder-grid { display: grid; grid-template-columns: repeat(3, 112px); grid-auto-rows: 112px; gap: 32px; align-content: start; padding: 37px 0 0 74px; }
  @keyframes folder-in { from { opacity: 0; scale: .9; } }
  @keyframes shade-in { from { background: transparent; } }
</style>
