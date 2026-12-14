<script lang="ts">
  import type PopupMenuView from './PopupMenu.svelte';
  import type { dockMenu as DockMenu } from './dock-menu';
  import { loadDockMenu, loadPopupMenu } from './surfaces';
  import { appById, isAvailable, type AppId } from '../apps/registry';
  import { fs, fsState } from '../fs/fs.svelte';
  import { TRASH } from '../fs/vfs';
  import { icon } from '../icons';
  import { safeStorage } from '../system/settings';
  import { switchWorkspace } from '../wm/windows';
  import { close, dockIcons, focus, launch, wm } from '../wm/wm.svelte';
  import { clickAction, dockItems, owner, pinApp, savePins, unpinApp, type Owner } from './dock';
  import { dock } from './pins.svelte';
  import { openLocations } from './file-manager.svelte';
  import { hideOverview, overview, showAppsClicked, spread } from './overview.svelte';
  // The menu and its items load on first use (prefetched when the browser is idle after login).
  let PopupMenu = $state.raw<typeof PopupMenuView | null>(null);
  let dockMenu = $state.raw<typeof DockMenu | null>(null);

  const store = safeStorage();
  let nav = $state<HTMLElement>();
  let menu = $state<{ app: Owner; anchor: DOMRect } | null>(null);
  let tip = $state<{ text: string; y: number } | null>(null);
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  let lastScroll = 0;

  /** The windows a dock icon stands for, the one used last first. */
  // An attached dialog is skip-taskbar (Mutter), and the dock leaves those out (appIcons.js getInterestingWindows).
  const windowsOf = (o: Owner) => wm.wins.filter((w) => !w.parent && owner(w, openLocations) === o).sort((a, b) => b.z - a.z);
  const focusedWin = $derived(wm.wins.find((w) => w.id === wm.focused));
  const focusedApp = $derived(focusedWin ? owner(focusedWin, openLocations) : null);

  // The Trash icon (locations.js TrashAppInfo): full or empty from the Trash's item count, read again
  // UPDATE_TRASH_DELAY after the last change.
  const UPDATE_TRASH_DELAY = 1000;
  const trashHasItems = () => fs().list(TRASH, { hidden: true }).length > 0;
  let trashFull = $state(trashHasItems());
  $effect(() => {
    void fsState.version;
    const t = setTimeout(() => (trashFull = trashHasItems()), UPDATE_TRASH_DELAY);
    return () => clearTimeout(t);
  });

  const items = $derived(
    dockItems({
      pins: dock.pins,
      running: [...new Set(wm.wins.map((w) => owner(w, openLocations)))].filter((o): o is AppId => o !== 'trash'),
      focusedApp,
      windows: (o) => windowsOf(o).length,
      available: (a) => isAvailable(appById(a)),
      trash: { show: appById('files').built, full: trashFull },
    }),
  );
  const nameOf = (o: Owner) => (o === 'trash' ? 'Trash' : appById(o).name);
  // The Trash opens trash:/// in Files (LocationAppInfo.launch).
  const open = (o: Owner) => (o === 'trash' ? launch('files', { path: TRASH }) : launch(o));

  // Minimise targets: each app tile's place on screen.
  $effect(() => {
    void items;
    const update = () => {
      for (const el of nav?.querySelectorAll<HTMLElement>('.tile[data-app]') ?? []) {
        dockIcons.set(el.dataset.app as Owner, el.querySelector('.icon-box')!.getBoundingClientRect());
      }
    };
    update();
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  });

  function activate(app: Owner) {
    if (overview.spread === app) {
      hideOverview();
      return;
    }
    const wins = windowsOf(app);
    const action = clickAction(wins.length, focusedApp === app && overview.mode === 'hidden');
    if (action === 'launch') open(app);
    else if (action === 'spread') spread(app);
    else {
      focus(wins[0].id);
      hideOverview();
    }
  }

  function onMenu(app: Owner, id: string) {
    if (id.startsWith('win:')) {
      focus(id.slice(4));
      hideOverview();
    } else if (id === 'new-window') open(app);
    else if ((id === 'pin' || id === 'unpin') && app !== 'trash') {
      dock.pins = id === 'pin' ? pinApp(dock.pins, app) : unpinApp(dock.pins, app);
      savePins(store, dock.pins);
    } else if (id === 'quit') for (const w of windowsOf(app)) close(w.id);
    else if (id === 'empty-trash') emptyTrash();
  }

  /** FileOperations2.EmptyTrash(ask_confirmation): Nautilus asks first, in a window of its own. */
  async function emptyTrash() {
    const { default: view } = await import('../apps/files/EmptyTrashWindow.svelte');
    // Opened as wide as an alert can be (600px), so it can measure its natural size before shrinking to it.
    await launch('files', undefined, { view, size: { w: 600, h: 160, minW: 300, minH: 100 }, title: '', alert: true });
  }

  function hover(app: Owner, el: HTMLElement) {
    clearTimeout(tipTimer);
    appById(app === 'trash' ? 'files' : app).load?.(); // prefetch the app's code
    const r = el.getBoundingClientRect();
    tipTimer = setTimeout(() => (tip = { text: nameOf(app), y: r.top + r.height / 2 }), 300);
  }
  function leave() {
    clearTimeout(tipTimer);
    tip = null;
  }

  function onwheel(e: WheelEvent) {
    const now = performance.now();
    if (now - lastScroll < 150 || e.deltaY === 0) return;
    lastScroll = now;
    switchWorkspace(wm, wm.workspace + (e.deltaY > 0 ? 1 : -1));
  }
  $effect(() => {
    if (menu && !PopupMenu) {
      Promise.all([loadPopupMenu(), loadDockMenu()])
        .then(([m, d]) => {
          dockMenu = d.dockMenu;
          PopupMenu = m.default;
        })
        .catch(() => (menu = null));
    }
  });
</script>

<nav class="dock" aria-label="Dock" bind:this={nav} {onwheel}>
  <div class="apps" role="toolbar" aria-orientation="vertical">
    {#each items as item, i (item.kind === 'app' ? item.app : `${item.kind}${i}`)}
      {#if item.kind === 'app'}
        {@const entry = appById(item.app)}
        <button
          class="tile"
          class:focused={item.focused}
          class:running={item.windows > 0}
          data-app={item.app}
          aria-label={entry.name}
          onclick={(e) => (e.shiftKey ? launch(item.app) : activate(item.app))}
          onauxclick={(e) => e.button === 1 && launch(item.app)}
          oncontextmenu={(e) => {
            e.preventDefault();
            leave();
            menu = { app: item.app, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() };
          }}
          onpointerenter={(e) => hover(item.app, e.currentTarget as HTMLElement)}
          onpointerleave={leave}
        >
          <span class="icon-box"><img src={icon(entry.icon)} alt="" width="48" height="48" draggable="false" /></span>
          {#if item.windows > 0}
            <span class="dots" aria-hidden="true">{#each { length: Math.min(item.windows, 4) } as _, d (d)}<i></i>{/each}</span>
          {/if}
        </button>
      {:else if item.kind === 'separator'}
        <div class="separator" role="separator"></div>
      {:else}
        <button
          class="tile"
          class:focused={item.focused}
          class:running={item.windows > 0}
          data-app="trash"
          aria-label="Trash"
          onclick={(e) => (e.shiftKey ? open('trash') : activate('trash'))}
          onauxclick={(e) => e.button === 1 && open('trash')}
          oncontextmenu={(e) => {
            e.preventDefault();
            leave();
            menu = { app: 'trash', anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() };
          }}
          onpointerenter={(e) => hover('trash', e.currentTarget as HTMLElement)}
          onpointerleave={leave}
        >
          <span class="icon-box"><img src={icon(item.full ? 'user-trash-full' : 'user-trash')} alt="" width="48" height="48" draggable="false" /></span>
          {#if item.windows > 0}
            <span class="dots" aria-hidden="true">{#each { length: Math.min(item.windows, 4) } as _, d (d)}<i></i>{/each}</span>
          {/if}
        </button>
      {/if}
    {/each}
  </div>
  <button class="tile show-apps" class:checked={overview.mode === 'apps'} aria-label="Show Apps" aria-pressed={overview.mode === 'apps'} onclick={showAppsClicked}>
    <span class="icon-box"><span class="sym" style:--icon={`url(${icon('view-app-grid-ubuntu-symbolic')})`}></span></span>
  </button>
</nav>

{#if tip}<div class="dash-label" style:top="{tip.y}px">{tip.text}</div>{/if}
{#if menu && PopupMenu && dockMenu}
  {@const m = menu}
  <PopupMenu
    items={dockMenu(
      nameOf(m.app),
      m.app === 'trash' ? null : dock.pins.includes(m.app),
      windowsOf(m.app).map((w) => ({ id: w.id, title: w.title })),
      m.app === 'trash' ? (trashFull ? [{ id: 'empty-trash', label: 'Empty Trash' }] : []) : (appById(m.app)?.actions ?? []),
    )}
    anchor={m.anchor}
    side="right"
    app
    label={nameOf(m.app)}
    onactivate={(id) => onMenu(m.app, id)}
    onclose={() => (menu = null)}
  />
{/if}

<style>
  /* #dashtodockContainer.left.extended.shrink.fixed: 66px of items and a 1px #202020 edge, in both styles. */
  .dock { position: fixed; left: 0; top: 32px; bottom: 0; width: 67px; z-index: 40; display: flex; flex-direction: column; padding-top: 3px; border-right: 1px solid #202020; background: var(--dock-bg); }
  .apps { display: flex; flex-direction: column; gap: 4px; }
  .tile { position: relative; display: block; padding: 0 3px; }
  .icon-box { display: grid; place-items: center; width: 60px; height: 60px; padding: 6px; border-radius: 16px; transition: background-color 100ms; }
  .icon-box img { width: 48px; height: 48px; }
  .tile:hover .icon-box, .tile.focused .icon-box, .show-apps.checked .icon-box { background: var(--dock-hover); }
  .tile:focus-visible .icon-box { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 80%, transparent); }
  /* Running dots (ubuntu-dock DOTS): one per window up to 4, on the side facing the screen edge. */
  .dots { position: absolute; left: 3px; top: 50%; translate: 0 -50%; display: grid; gap: 2.7px; }
  .dots i { width: 5.45px; height: 5.45px; border-radius: 50%; background: #f2f2f2; }
  .separator { height: 1px; margin: -1px 9px; background: rgb(242 242 242 / .1); } /* 48 wide, 3px from each icon */
  .show-apps { margin-top: auto; padding-bottom: 3px; color: #f2f2f2; }
  .show-apps .sym { width: 48px; height: 48px; }
  /* .dash-label: dark pill 8px from the dock. */
  .dash-label {
    position: fixed; left: 74px; z-index: 60; translate: 0 -50%; padding: 6px 12px; border-radius: 999px;
    background: var(--tooltip-bg); border: 1px solid var(--tooltip-border); color: #fff; white-space: nowrap;
    animation: label-in 150ms var(--ease) both; pointer-events: none;
  }
  @keyframes label-in { from { opacity: 0; } }
</style>
