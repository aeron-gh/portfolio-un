<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // The dock's app menu with small pictures of the app's windows (DockAppIconMenu, windowPreview.js).
  import { untrack } from 'svelte';
  import { bookmarkPlace } from '../apps/files/bookmarks';
  import { awake, prefs as files } from '../apps/files/session.svelte';
  import { appById } from '../apps/registry';
  import { safeStorage } from '../system/settings';
  import type { Win } from '../wm/windows';
  import { close, focus, launch, wm } from '../wm/wm.svelte';
  import { pinApp, savePins, unpinApp, type Owner } from './dock';
  import { byName, dockMenu, inOrder, previewSize } from './dock-menu';
  import { hideOverview } from './overview.svelte';
  import { icon } from './panel-icons';
  import { dock } from './pins.svelte';
  import PopupMenu from './PopupMenu.svelte';

  let { app, name, windows, anchor, side, trashFull, open, onclose }: {
    app: Owner;
    name: string;
    windows: Win[];
    anchor: DOMRect;
    side: 'right' | 'left' | 'top';
    trashFull: boolean;
    open: () => void;
    onclose: () => void;
  } = $props();

  const entry = $derived(app === 'trash' ? null : appById(app));
  const pinned = $derived(app === 'trash' ? null : dock.pins.includes(app));
  const actions = $derived(app === 'trash' ? (trashFull ? [{ id: 'empty-trash', label: 'Empty Trash' }] : []) : (entry?.actions ?? []));
  // Files adds its bookmarks while its process runs: 12 seconds longer than its last window.
  const filesRuns = untrack(() => app === 'files' && (wm.wins.some((w) => w.app === 'files') || performance.now() < awake.until));
  const added = filesRuns ? files.bookmarks.map((b) => ({ id: `folder:${b.path}`, label: bookmarkPlace(b).label })).sort(byName) : []; // ponytail: an open menu keeps them

  // A closed window's picture shrinks away before it goes (_animateOutAndDestroy).
  let shown = $state.raw(untrack(() => inOrder(windows, wm.workspace)));
  const total = untrack(() => windows.length);
  const leaving = new Set<string>(); // once each, however often the window list changes meanwhile
  $effect(() => {
    const gone = shown.filter((w) => !windows.includes(w) && !leaving.has(w.id));
    if (gone.length && !windows.length && pinned === false) return onclose(); // its icon left the dock
    for (const w of gone) {
      leaving.add(w.id);
      const row = document.querySelector<HTMLElement>(`.app-menu [data-id="win:${w.id}"]`);
      const drop = () => (shown = shown.filter((s) => s !== w));
      if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) drop();
      else row.animate({ opacity: [1, 0], height: [`${row.offsetHeight}px`, '0'], paddingBlock: ['', '0'] }, 250).finished.then(drop, drop);
    }
  });

  const items = $derived(
    dockMenu(name, pinned, shown.map((w) => ({ id: w.id, title: w.title, here: w.workspace === wm.workspace })), {
      actions,
      added,
      snap: entry?.snap,
      quit: windows.length < total ? windows.length + 1 : total, // the dock updates its menu before it counts again
    }),
  );

  function act(id: string) {
    if (id.startsWith('win:')) {
      focus(id.slice(4));
      hideOverview();
    } else if (id === 'new-window') open();
    else if (id.startsWith('folder:')) launch('files', { path: id.slice(7) });
    // ponytail: opens the first page, our catalogue has no page for the snaps Ubuntu comes with
    else if (id === 'details') launch('app-center').then(hideOverview);
    else if ((id === 'pin' || id === 'unpin') && app !== 'trash') {
      dock.pins = id === 'pin' ? pinApp(dock.pins, app) : unpinApp(dock.pins, app);
      savePins(safeStorage(), dock.pins);
    } else if (id === 'quit') for (const w of windows) close(w.id);
    else if (id === 'empty-trash') emptyTrash();
  }

  /** FileOperations2.EmptyTrash(ask_confirmation): Nautilus asks first, in a window of its own. */
  async function emptyTrash() {
    const { default: view } = await import('../apps/files/EmptyTrashWindow.svelte');
    // Opened as wide as an alert can be (600px), so it can measure its natural size before shrinking to it.
    await launch('files', undefined, { view, size: { w: 600, h: 160, minW: 300, minH: 100 }, title: '', alert: true });
  }

  /** Puts a copy of the window in the box. ponytail: a still one, where the Shell's keeps moving. */
  const copyOf = (id: string) => (box: HTMLElement) => {
    const el = document.querySelector<HTMLElement>(`.window[data-win="${id}"]`);
    if (!el) return;
    const copy = el.cloneNode(true) as HTMLElement;
    const [from, to] = [el, copy].map((root) => [...root.querySelectorAll<HTMLElement>('*')]);
    copy.classList.remove('hidden', 'overviewing', 'ov-hidden', 'opening', 'unminimizing');
    copy.style.translate = 'none';
    copy.style.scale = '1';
    for (const name of ['data-win', 'data-app', 'role', 'aria-label', 'tabindex']) copy.removeAttribute(name);
    // No page may take a picture of another site, so the site is loaded once more, without its scripts.
    copy.querySelectorAll('iframe').forEach((f) => f.setAttribute('sandbox', ''));
    copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    box.replaceChildren(copy);
    from.forEach((e, i) => {
      if (e.scrollTop || e.scrollLeft) to[i].scrollTo({ top: e.scrollTop, left: e.scrollLeft, behavior: 'instant' });
      if (e instanceof HTMLCanvasElement && e.width && e.height) (to[i] as HTMLCanvasElement).getContext('2d')?.drawImage(e, 0, 0);
    });
  };
</script>

{#snippet picture(id: string, seen: boolean)}
  {@const w = shown.find((s) => `win:${s.id}` === id)}
  {#if w}
    {@const p = previewSize(w.rect.w, w.rect.h, w.state === 'maximized' ? 'none' : entry?.gtk3 ? 'firefox' : 'gtk4')}
    <span class="shot" style="--w: {p.w}px; --h: {p.h}px">
      {#if seen}<span class="copy" inert aria-hidden="true" style="--sx: {p.scale}; --sy: {p.scale * (1 - 7 / p.h)}; --x: {p.x}px; --y: {p.y}px" {@attach copyOf(w.id)}></span>{/if}
    </span>
    <span class="title">{w.title}</span>
    <!-- _windowCanClose: not while a dialog is attached -->
    {#if !wm.wins.some((d) => d.parent === w.id)}
      <button class="close" tabindex="-1" aria-label="Close" onclick={(e) => (e.stopPropagation(), close(w.id))}>
        <span class="sym" style:--icon={`url(${icon('window-close-symbolic')})`}></span>
      </button>
    {/if}
  {/if}
{/snippet}

<PopupMenu {items} {anchor} {side} {picture} app maxHeight={wm.area.h} label={name} onactivate={act} {onclose} />

<style>
  /* The 7px under the picture come off its own height, so the window in it is a little flat (_cloneBin). */
  .shot { position: relative; display: block; width: var(--w); height: var(--h); left: calc(round(down, (100% + 15px - var(--w)) / 2, 1px) - 7.5px); } /* on a whole pixel, 7px of padding */
  .copy { position: absolute; inset: 0 0 7px; overflow: clip; isolation: isolate; }
  .copy > :global(.window) { transform: scale(var(--sx), var(--sy)) translate(var(--x), var(--y)); }
  .title { display: block; max-width: 250px; margin: 0 auto; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* .window-close, in the corner of the space the window has. */
  .close {
    position: absolute; right: 7px; top: 7px; box-sizing: content-box; width: 32px; height: 32px; padding: 3px; display: grid; place-items: center;
    border: 2px solid transparent; border-radius: 999px; background: rgb(52 52 52 / .98); color: #f2f2f2;
    box-shadow: 0 2px 4px 0 rgb(0 0 0 / .05); opacity: 0; transition: opacity 200ms ease-out, background-color 100ms;
  }
  .close .sym { width: 24px; height: 24px; }
  .close:hover { background: rgb(70 70 70 / .98); }
  .close:active { background: rgb(85 85 85 / .98); }
  :global(.item.active) > .close { opacity: 1; }
  :global(.fold .item:first-child) > .close { top: 15px; }
</style>
