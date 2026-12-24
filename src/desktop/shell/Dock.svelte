<script lang="ts">
  import type PopupMenuView from './PopupMenu.svelte';
  import type { dockMenu as DockMenu } from './dock-menu';
  import { loadDockMenu, loadPopupMenu } from './surfaces';
  import { appById, isAvailable, type AppId } from '../apps/registry';
  import { fs, fsState } from '../fs/fs.svelte';
  import { TRASH } from '../fs/vfs';
  import { icon } from '../icons';
  import { prefs } from '../system/prefs.svelte';
  import { safeStorage } from '../system/settings';
  import { switchWorkspace } from '../wm/windows';
  import { close, dockIcons, focus, launch, wm } from '../wm/wm.svelte';
  import { clickAction, dockItems, owner, pinApp, savePins, unpinApp, type Owner } from './dock';
  import { dock } from './pins.svelte';
  import { openLocations } from './file-manager.svelte';
  import { hideOverview, overview, showAppsClicked, spread } from './overview.svelte';
  import { dockWidth } from './layout';
  import type { dockArt } from './dock-art';
  // The menu and its items load on first use (prefetched when the browser is idle after login).
  let PopupMenu = $state.raw<typeof PopupMenuView | null>(null);
  let dockMenu = $state.raw<typeof DockMenu | null>(null);

  const store = safeStorage();
  let nav = $state<HTMLElement>();
  let menu = $state<{ app: Owner; anchor: DOMRect } | null>(null);
  let tip = $state.raw<{ text: string; r: DOMRect } | null>(null);
  let label = $state<HTMLElement>();
  let tipTimer: ReturnType<typeof setTimeout> | undefined;
  let lastScroll = 0;

  const side = $derived(prefs.dockSide);
  // The theme draws small and big icons anew: those files load only for a dock of such a size.
  let art = $state.raw<typeof dockArt>();
  $effect(() => {
    if (prefs.dockSize <= 32 || prefs.dockSize > 48) import('./dock-art').then((m) => (art = m.dockArt)).catch(() => {});
  });
  const picture = (name: string) => art?.(name, prefs.dockSize) ?? icon(name);
  /** isolate-workspaces: only this workspace's windows count. */
  const mine = $derived(prefs.currentWorkspaceOnly ? wm.wins.filter((w) => w.workspace === wm.workspace) : wm.wins);
  /** The windows a dock icon stands for, the one used last first. */
  // An attached dialog is skip-taskbar (Mutter), and the dock leaves those out (appIcons.js getInterestingWindows).
  const windowsOf = (o: Owner) => mine.filter((w) => !w.parent && owner(w, openLocations) === o).sort((a, b) => b.z - a.z);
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
      running: [...new Set(mine.map((w) => owner(w, openLocations)))].filter((o): o is AppId => o !== 'trash'),
      focusedApp,
      windows: (o) => windowsOf(o).length,
      available: (a) => isAvailable(appById(a)),
      trash: { show: prefs.dockTrash && appById('files').built, full: trashFull },
    }),
  );
  const nameOf = (o: Owner) => (o === 'trash' ? 'Trash' : appById(o).name);
  // The Trash opens trash:/// in Files (LocationAppInfo.launch).
  const open = (o: Owner) => (o === 'trash' ? launch('files', { path: TRASH }) : launch(o));

  // Auto-hide (intellihide.js): away while a window covers its place, unless the pointer is on it or its menu is open.
  let covered = $state(false);
  let near = $state(false);
  let nearTimer: ReturnType<typeof setTimeout> | undefined;
  const away = $derived(covered && !near && !menu && overview.mode === 'hidden');
  $effect(() => {
    void [items, side, prefs.dockSize, prefs.dockPanel, wm.area];
    if (!nav || !prefs.dockAutohide) return void (covered = false);
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = nav; // where it is when it shows
    covered = wm.wins.some(({ rect: r, minimized, workspace }) =>
      !minimized && workspace === wm.workspace && r.x < x + w && r.x + r.w >= x && r.y < y + h && r.y + r.h >= y);
  });
  /** show-delay and hide-delay of docking.js. */
  function come(on: boolean, delay: number) {
    clearTimeout(nearTimer);
    nearTimer = setTimeout(() => (near = on), delay);
  }
  // A page cannot feel the push that calls the dock, but it sees the pointer rest at that edge or leave over it.
  function pushed({ clientX: x, clientY: y }: MouseEvent) {
    if (away && (side === 'left' ? x <= 0 : side === 'right' ? x >= innerWidth : y >= innerHeight)) come(true, 0);
  }

  // Minimise targets: each app tile's place on screen.
  $effect(() => {
    void [items, side, prefs.dockSize, prefs.dockPanel];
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

  function hover(el: HTMLElement, text: string, app?: AppId) {
    clearTimeout(tipTimer);
    if (app) appById(app).load?.(); // prefetch the app's code
    tipTimer = setTimeout(() => (tip = { text, r: el.getBoundingClientRect() }), 300);
  }
  function leave() {
    clearTimeout(tipTimer);
    tip = null;
  }
  // appIcons.js itemShowLabel: 3px from the icon's area, in its middle, and 5px inside the screen.
  $effect(() => {
    if (!tip || !label) return;
    const { r } = tip;
    const { offsetWidth: w, offsetHeight: h } = label;
    const across = Math.min(Math.floor(r.left + (r.width - w) / 2), innerWidth - w - 5);
    label.style.translate =
      side === 'bottom'
        ? `${across < 5 ? 0 : across}px ${r.top - h - 3}px`
        : `${side === 'left' ? r.right + 3 : r.left - w - 3}px ${Math.floor(r.top + (r.height - h) / 2)}px`;
  });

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

<nav
  class="dock {side}"
  class:box={!prefs.dockPanel}
  class:away
  style="--s: {prefs.dockSize}px; --w: {dockWidth(prefs)}px"
  aria-label="Dock"
  bind:this={nav}
  {onwheel}
  onpointerenter={() => prefs.dockAutohide && come(true, 0)}
  onpointerleave={() => prefs.dockAutohide && come(false, 200)}
>
  <div class="apps" role="toolbar" aria-orientation={side === 'bottom' ? 'horizontal' : 'vertical'}>
    {#each items as item (item.kind === 'app' ? item.app : item.kind)}
      {#if item.kind === 'separator'}
        <div class="separator" role="separator"></div>
      {:else}
        {@const app = item.kind === 'app' ? item.app : 'trash'}
        <button
          class="tile"
          class:focused={item.focused}
          class:running={item.windows > 0}
          data-app={app}
          aria-label={nameOf(app)}
          onclick={(e) => (e.shiftKey ? open(app) : activate(app))}
          onauxclick={(e) => e.button === 1 && open(app)}
          oncontextmenu={(e) => {
            e.preventDefault();
            leave();
            menu = { app, anchor: e.currentTarget.getBoundingClientRect() };
          }}
          onpointerenter={(e) => hover(e.currentTarget, nameOf(app), app === 'trash' ? 'files' : app)}
          onpointerleave={leave}
        >
          <span class="icon-box"><img src={picture(item.kind === 'app' ? appById(item.app).icon : item.full ? 'user-trash-full' : 'user-trash')} alt="" draggable="false" /></span>
          {#if item.windows > 0}
            <span class="dots" aria-hidden="true">{#each { length: Math.min(item.windows, 4) } as _, d (d)}<i></i>{/each}</span>
          {/if}
        </button>
      {/if}
    {/each}
  </div>
  <button
    class="tile show-apps"
    class:checked={overview.mode === 'apps'}
    aria-label="Show Apps"
    aria-pressed={overview.mode === 'apps'}
    onclick={showAppsClicked}
    onpointerenter={(e) => hover(e.currentTarget, 'Show Apps')}
    onpointerleave={leave}
  >
    <span class="icon-box"><span class="sym" style:--icon={`url(${icon('view-app-grid-ubuntu-symbolic')})`}></span></span>
  </button>
</nav>

<svelte:document onmouseleave={pushed} />
{#if away}<div class="edge {side}" onpointerenter={() => come(true, 250)} onpointerleave={() => clearTimeout(nearTimer)}></div>{/if}
{#if tip}<div class="dash-label" bind:this={label}>{tip.text}</div>{/if}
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
    side={side === 'left' ? 'right' : side === 'right' ? 'left' : 'top'}
    app
    label={nameOf(m.app)}
    onactivate={(id) => onMenu(m.app, id)}
    onclose={() => (menu = null)}
  />
{/if}

<style>
  /* dashtodock.css .shrink and Yaru's rules for it. --s: the icon size. --w: the dock across. */
  .dock { position: fixed; inset: 32px auto 0 0; z-index: 40; display: flex; flex-direction: column; box-sizing: border-box; width: var(--w); padding: 3px 1px 3px 0; }
  .dock::before { content: ''; position: absolute; inset: 0; z-index: -1; border-right: 1px solid #202020; background: var(--dock-bg); }
  .apps { display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow: auto; scrollbar-width: none; }
  .tile { position: relative; flex: none; display: block; padding: 0 3px; }
  .icon-box { display: grid; place-items: center; box-sizing: border-box; width: calc(var(--s) + 12px); height: calc(var(--s) + 12px); border-radius: 12px; transition: background-color 100ms; }
  .icon-box img { width: var(--s); height: var(--s); }
  .tile:hover .icon-box { background: rgb(255 255 255 / .1); }
  .tile.focused .icon-box { background: var(--dock-hover); }
  .show-apps.checked .icon-box { background: rgb(255 255 255 / .25); }
  .tile:focus-visible .icon-box { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 80%, transparent); }
  /* Running dots (ubuntu-dock DOTS): one per window up to 4, on the side facing the screen edge, 1/11 of the box wide. */
  .dots { --d: calc((var(--s) + 12px) / 11); position: absolute; left: 3px; top: 50%; translate: 0 -50%; display: grid; gap: calc(var(--d) / 2); }
  .dots i { width: var(--d); height: var(--d); border-radius: 50%; background: var(--accent); }
  .separator { flex: none; height: 1px; margin: -1px 9px; background: rgb(242 242 242 / .1); } /* 3px from each icon */
  .show-apps { margin-top: auto; color: #f2f2f2; }
  .show-apps .sym { width: var(--s); height: var(--s); }

  .right { inset: 32px 0 0 auto; padding: 3px 0 3px 1px; }
  .right::before { border: 0; }
  .right .dots { left: auto; right: 3px; }

  .bottom { inset: auto 0 0; flex-direction: row; width: auto; height: var(--w); padding: 1px 3px 0; }
  .bottom::before { border: 0; border-top: 1px solid #202020; }
  .bottom .apps { flex-direction: row; }
  .bottom .tile { padding: 3px 0; }
  .bottom .dots { left: 50%; top: auto; bottom: 3px; translate: -50% 0; grid-auto-flow: column; }
  .bottom .separator { width: 1px; height: auto; margin: 9px -1px; }
  .bottom .show-apps { margin: 0 0 0 auto; }
  /* The button of its own at the end is a pixel nearer to the screen's middle there, and in a box one nearer to the edge. */
  .bottom .show-apps { translate: 0 -1px; }
  .right .show-apps { translate: -1px 0; }

  /* Panel mode off: a box of its own, 4px from the edge. */
  .box { bottom: 1px; height: fit-content; max-height: calc(90% - 29px); margin-block: auto; padding: 3px 1px 3px 4px; }
  .box::before { inset: 0 1px 0 4px; border: 0; border-radius: 15px; }
  .box .separator { background: rgb(255 255 255 / .3); }
  .box .show-apps { margin-top: 2px; }
  .box.right { padding: 3px 5px 3px 0; }
  .box.right::before { inset: 0 4px 0 1px; }
  .box.bottom { inset: auto 1px 0 0; width: fit-content; max-width: 90%; height: var(--w); max-height: none; margin: 0 auto; padding: 0 3px 5px; }
  .box.bottom::before { inset: 1px 0 4px; }
  .box.bottom .show-apps { margin: 0 0 0 2px; translate: 0 1px; }
  .box.right .show-apps { translate: 1px 0; }

  /* docking.js slides it out over 200ms. */
  .dock { transition: translate 200ms cubic-bezier(.5, 1, .89, 1), visibility 200ms; }
  .away { translate: -100% 0; visibility: hidden; }
  .away.right { translate: 100% 0; }
  .away.bottom { translate: 0 100%; }
  .edge { position: fixed; inset: 32px auto 0 0; z-index: 40; width: 1px; }
  .edge.right { inset: 32px 0 0 auto; }
  .edge.bottom { inset: auto 0 0; width: auto; height: 1px; }

  .dash-label {
    position: fixed; left: 0; top: 0; z-index: 60; padding: 6px 12px; border-radius: 999px;
    background: var(--tooltip-bg); border: 1px solid var(--tooltip-border); color: #fff; white-space: nowrap;
    animation: label-in 150ms var(--ease) both; pointer-events: none;
  }
  @keyframes label-in { from { opacity: 0; } }
</style>
