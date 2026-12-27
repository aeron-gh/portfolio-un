<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // Image Viewer (Loupe 50.0): image_window.ui, image_view.ui and properties_view.ui.
  import { tick } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { fs, fsState } from '../../fs/fs.svelte';
  import { basename, dirname } from '../../fs/vfs';
  import { icon } from '../icons';
  import { useWindow } from '../../wm/window-context';
  import { fitToContent, launch } from '../../wm/wm.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu, { type MenuSection } from '../adw/PopoverMenu.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import Toast from '../adw/Toast.svelte';
  import { formatSize } from '../files/format';
  import type { AppProps } from '../registry';
  import appIcon from './icons/org.gnome.Loupe.png?url';
  import { bestFit, firstSize, formatName, imagesIn, LEVELS, MAX_ZOOM, percent, sizeText, stamp, STEP, turned, WHEEL, zoomBy, type Size } from './view';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const sym = (name: string) => icons[`./icons/${name}.svg`] ?? icon(name);

  let { winId, args }: AppProps = $props();
  const w = useWindow();
  w.win.style = 'dark'; // application.rs: Loupe forces the dark style
  const startPath = (args as { path?: string } | undefined)?.path ?? null;

  // ---- the image and its folder (file_model.rs) ---------------------------
  let path = $state<string | null>(startPath);
  let dir = $state(0); // how the last page came: -1 from the left, 1 from the right, 0 at once
  let reloads = $state(0);
  const node = $derived((void fsState.version, path ? fs().stat(path) : null));
  const folder = $derived(path ? dirname(path) : null);
  const list = $derived((void fsState.version, folder ? imagesIn(fs().list(folder)).map((n) => `${folder === '/' ? '' : folder}/${n}`) : []));
  const at = $derived(path ? list.indexOf(path) : -1);
  $effect(() => {
    w.win.title = path ? basename(path) : 'Image Viewer';
  });
  // The title's full width, so the header centres and shortens it as GtkCenterLayout does.
  let titleEl = $state<HTMLElement>();
  let titleW = $state(0);
  $effect(() => {
    void path;
    void document.fonts.ready.then(tick).then(() => titleEl && (titleW = titleEl.scrollWidth));
  });

  let natural = $state<Size | null>(null);
  let failed = $state(false);
  const broken = $derived(failed || (!!node && !node.url));
  /** A new page starts at best fit, upright (image_view.rs:828-838). */
  function show(next: string | null, from = 0) {
    [path, dir, natural, failed, zoom, deg] = [next, from, null, false, null, 0];
    if (!next) props = false; // the start page again: no Properties, no fullscreen
    if (!next && document.fullscreenElement === root) void document.exitFullscreen();
    wake();
  }
  const step = (by: number, animate: boolean) => list[at + by] && show(list[at + by], animate ? by : 0);

  // The page stack is homogeneous, so the window is never shorter than the start page's natural height.
  const START_PAGE_H = 404;
  let sized = false;
  function loaded(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    natural = { w: img.naturalWidth, h: img.naturalHeight };
    if (sized || path !== startPath) return;
    sized = true; // window.rs: only the window's first image sizes it, plus the 47px header
    const s = firstSize(natural, { w: innerWidth, h: innerHeight });
    fitToContent(winId, Math.max(s.h, START_PAGE_H) + 46, s.w);
  }

  async function openFiles() {
    menu = null;
    const { choose } = await import('../../shell/file-chooser');
    const filters = [{ name: 'Supported image formats', mime: 'image/*' }, { name: 'All files', mime: null }];
    const answer = await choose(winId, { mode: 'open-files', title: 'Open Image', filters, filter: 0, folder: folder ?? undefined });
    // ponytail: of several files, the first opens with its folder (Loupe browses just the chosen ones).
    if (answer?.paths[0]) show(answer.paths[0]);
  }

  async function background() {
    menu = null;
    const { askBackground } = await import('../../shell/set-background');
    if (path) void askBackground(winId, path, () => (toast = { title: 'Set as background.' }));
  }

  // ---- zoom, rotation and panning (zoom.rs, rotation.rs, input_handling.rs) ----
  let view = $state({ w: 0, h: 0 });
  let scroller = $state<HTMLElement>();
  let zoom = $state<number | null>(null); // null: best fit
  let deg = $state(0); // CSS degrees, clockwise
  const shape = $derived(natural ? turned(natural, deg) : null);
  const fit = $derived(shape && view.w ? bestFit(shape, view) : 1);
  const z = $derived(zoom ?? fit);
  const outer = $derived(shape ? { w: shape.w * z, h: shape.h * z } : { w: 0, h: 0 });

  /** Zooms about a point of the view, which stays over the same spot of the image. */
  async function zoomTo(next: number | null, pt = { x: view.w / 2, y: view.h / 2 }) {
    if (!shape || !scroller) return;
    const pad = (s: { w: number; h: number }) => ({ x: Math.max(0, (view.w - s.w) / 2), y: Math.max(0, (view.h - s.h) / 2) });
    const [old, p] = [z, pad(outer)];
    const u = { x: (scroller.scrollLeft + pt.x - p.x) / old, y: (scroller.scrollTop + pt.y - p.y) / old };
    zoom = next === null ? null : Math.min(MAX_ZOOM, next);
    await tick();
    const q = pad(outer);
    scroller.scrollLeft = u.x * z + q.x - pt.x;
    scroller.scrollTop = u.y * z + q.y - pt.y;
  }
  const zoomIn = (pt?: { x: number; y: number }) => void zoomTo(zoomBy(z, STEP, fit), pt);
  const zoomOut = (pt?: { x: number; y: number }) => zoom !== null && void zoomTo(zoomBy(z, 1 / STEP, fit), pt);
  const rotate = (by: number) => shape && ((deg += by), (menu = null));

  // ponytail: any wheel zooms, as Loupe's mouse wheel does (a browser pinch is Ctrl+wheel).
  function onwheel(e: WheelEvent) {
    if (!shape || !scroller || e.shiftKey) return;
    e.preventDefault();
    const r = scroller.getBoundingClientRect();
    const notches = e.deltaMode === 1 ? e.deltaY / 3 : e.deltaY / 100;
    void zoomTo(zoomBy(z, WHEEL ** -notches, fit), { x: e.clientX - r.left, y: e.clientY - r.top });
  }
  let grab: { x: number; y: number } | null = $state(null);
  function onpointerdown(e: PointerEvent) {
    if (e.button > 1 || !scroller || (outer.w <= view.w && outer.h <= view.h)) return;
    grab = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onpointermove(e: PointerEvent) {
    if (!grab || !scroller) return;
    scroller.scrollLeft -= e.clientX - grab.x;
    scroller.scrollTop -= e.clientY - grab.y;
    grab = { x: e.clientX, y: e.clientY };
  }

  /** sliding_view.rs: the new page slides 100px in over 250ms while the old one drifts away. */
  function card(_: Element, { by, out = false }: { by: number; out?: boolean }) {
    return {
      duration: by ? 250 : 0,
      easing: cubicOut,
      css: (t: number) => (out ? `translate: ${-by * Math.max(0, 0.5 - t) * 100}px 0` : `translate: ${by * (1 - t) * 100}px 0; opacity: ${t}`),
    };
  }

  // ---- the floating controls: shown 200ms, gone 1000ms after 3s still (controls.rs) ----
  let controls = $state(true);
  let over = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = { x: -1, y: -1 };
  function wake(e?: PointerEvent) {
    if (e && e.clientX === last.x && e.clientY === last.y) return;
    if (e) last = { x: e.clientX, y: e.clientY };
    controls = true;
    clearTimeout(timer);
    timer = setTimeout(() => (controls = over || !!menu || zoomMenu), 3000);
  }
  $effect(() => () => clearTimeout(timer));
  wake(); // image_window.rs:862: the first image shows the controls, then they hide

  // ---- fullscreen: the browser's, on this window --------------------------
  let root = $state<HTMLElement>();
  let full = $state(false);
  const osd = $derived(full && !props); // image_window.rs:1008: the header lies over the image
  $effect(() => root?.focus({ preventScroll: true })); // the window frame takes focus first (Window.svelte)
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : path ? root?.requestFullscreen() : null)?.catch(() => {});

  // ---- Properties (properties_view.ui) -------------------------------------
  let width = $state(0);
  let props = $state(false); // ponytail: not kept between visits as Loupe's show-properties setting is
  const rows = $derived(
    node && natural
      ? [
          [['Image Size', sizeText(natural)], ['Image Format', formatName(node.mime ?? '')], ['File Size', formatSize(node.size)]],
          [['File Modified', stamp(node.mtime)]], // no File Created: the file system keeps no birth time
        ]
      : [],
  );

  // ---- delete, copy (image_window.rs:609-736) ------------------------------
  let toast = $state<{ title: string; button?: string; onbutton?: () => void } | null>(null);
  let asking = $state(false);
  function trash() {
    if (!path) return;
    menu = null;
    const [i, before] = [at, list];
    try {
      const where = fs().trash(path);
      const undo = () => ((toast = null), show(fs().restore(where)));
      toast = { title: 'Image moved to trash', button: 'Undo', onbutton: undo };
      show(before[i + 1] ?? before[i - 1] ?? null, before[i + 1] ? 1 : -1);
    } catch {
      toast = { title: 'Failed to move image to trash' };
    }
  }
  function remove(answer: string) {
    asking = false;
    if (answer !== 'delete' || !path) return;
    const [i, before] = [at, list];
    try {
      fs().remove(path);
      show(before[i + 1] ?? before[i - 1] ?? null, before[i + 1] ? 1 : -1);
    } catch {
      toast = { title: 'Failed to delete image' };
    }
  }
  let imgEl = $state<HTMLImageElement>();
  async function copy() {
    menu = null;
    if (!imgEl || !natural) return;
    const canvas = Object.assign(document.createElement('canvas'), { width: natural.w, height: natural.h });
    canvas.getContext('2d')!.drawImage(imgEl, 0, 0);
    const png = new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no()), 'image/png'));
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      toast = { title: 'Image copied to clipboard' };
    } catch {
      // A picture from another site cannot be read back, and Loupe shows nothing when a copy fails.
    }
  }

  // ---- menus (image_window.ui, image_page.ui, image_view.ui) ---------------
  let menu = $state<{ anchor: HTMLElement; point?: { x: number; y: number }; sections: MenuSection[] } | null>(null);
  let mainButton = $state<HTMLElement>();
  let zoomButton = $state<HTMLElement>();
  let zoomMenu = $state(false);
  let typed = $state('');
  let about = $state<Promise<typeof import('../adw/AboutDialog.svelte')> | null>(null);
  const mainMenu = (): MenuSection[] => [
    [{ label: 'New Window', accel: 'Ctrl+N', onactivate: () => void launch('image-viewer') }, { label: 'Open…', accel: 'Ctrl+O', onactivate: () => void openFiles() }],
    [{ label: 'Open With…', accel: 'Shift+Ctrl+O', disabled: !path }, { label: 'Print…', accel: 'Ctrl+P', disabled: !path }],
    rotateRow,
    [{ label: 'Set as Background…', accel: 'Ctrl+F8', disabled: !path, onactivate: background }, { label: 'Delete', accel: 'Delete', disabled: !path, onactivate: trash }],
    [
      { label: 'Help', accel: 'F1' },
      { label: 'Keyboard Shortcuts', accel: 'Ctrl+?' },
      { label: 'About Image Viewer', onactivate: () => ((menu = null), (about = import('../adw/AboutDialog.svelte'))) },
    ],
  ];
  const pageMenu = (): MenuSection[] => [
    [{ label: 'Open With…', accel: 'Shift+Ctrl+O' }, { label: 'Print…', accel: 'Ctrl+P' }],
    rotateRow,
    // image_page.ui: win.copy-image has no accel of its own
    [{ label: 'Set as Background…', accel: 'Ctrl+F8', onactivate: background }, { label: 'Delete', accel: 'Delete', onactivate: trash }, { label: 'Copy', onactivate: () => void copy() }],
  ];
  const toggleMain = () => (menu = menu?.anchor === mainButton || !mainButton ? null : { anchor: mainButton, sections: mainMenu() });
  function oncontextmenu(e: MouseEvent) {
    e.preventDefault();
    if (shape) menu = { anchor: e.currentTarget as HTMLElement, point: { x: e.clientX, y: e.clientY }, sections: pageMenu() };
  }
  const levelMenu = (): MenuSection[] => [
    LEVELS.map((l, i) => ({ label: percent(l), accel: i < 3 ? `Ctrl+${l}` : undefined, onactivate: () => ((zoomMenu = false), void zoomTo(l)) })),
    zoomEntry,
  ];
  const typedZoom = $derived(Number.parseFloat(typed.replace('%', '')) / 100);
  const typedOk = $derived(typedZoom > 0 && typedZoom <= MAX_ZOOM && Math.abs(typedZoom - z) > 1e-4);
  const applyTyped = () => typedOk && ((zoomMenu = false), void zoomTo(typedZoom));

  // ---- keys (actions.rs:300-376, window.rs:316-344) -------------------------
  function keys(e: KeyboardEvent) {
    wake();
    if ((e.target as HTMLElement).closest('input')) return;
    const [k, ctrl] = [e.key, e.ctrlKey || e.metaKey];
    const act = (fn: () => unknown) => (e.preventDefault(), fn());
    if (ctrl && k === 'o') return act(openFiles);
    if (ctrl && k === 'n') return act(() => launch('image-viewer'));
    if (k === 'F10') return act(toggleMain);
    if (k === 'F11' && path) return act(fullscreen);
    if (k === 'Escape' && full) return act(fullscreen);
    if (!path) return;
    if (ctrl && k === 'F8') act(background);
    else if (k === 'F9' || (e.altKey && k === 'Enter')) act(() => (props = !props));
    else if (k === 'F5') act(() => (reloads++, show(path)));
    else if (k === 'Delete' && e.shiftKey) act(() => (asking = true));
    else if (k === 'Delete') act(trash);
    else if (ctrl && k === 'c' && !getSelection()?.toString()) act(copy);
    else if (ctrl && k.toLowerCase() === 'r') act(() => rotate(e.shiftKey ? -90 : 90));
    else if (ctrl && k.startsWith('Arrow') && scroller) {
      const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k] ?? [0, 0];
      act(() => scroller!.scrollBy(dx * view.w * 0.1, dy * view.h * 0.1));
    } else if (k === 'ArrowLeft' || k === 'PageDown') act(() => step(-1, false));
    else if (k === 'ArrowRight' || k === 'PageUp') act(() => step(1, false));
    else if (k === 'Home') act(() => list[0] && show(list[0], at === 1 ? -1 : 0));
    else if (k === 'End') act(() => list.length && show(list[list.length - 1], at === list.length - 2 ? 1 : 0));
    else if (['+', '='].includes(k)) act(() => zoomIn());
    else if (k === '-') act(() => zoomOut());
    else if (k === '0') act(() => zoomTo(null));
    else if (['1', '2', '3'].includes(k)) act(() => zoomTo(Number(k)));
  }
</script>

{#snippet rotateRow()}
  <div class="inline-row">
    <span class="caption">Rotate</span>
    <button class="adw-button flat inline" aria-label="Rotate Left" title="Rotate Left" disabled={!shape} onclick={() => rotate(-90)}>
      <span class="sym" style:--icon={`url(${sym('object-rotate-left-symbolic')})`}></span>
    </button>
    <button class="adw-button flat inline" aria-label="Rotate Right" title="Rotate Right" disabled={!shape} onclick={() => rotate(90)}>
      <span class="sym" style:--icon={`url(${sym('object-rotate-right-symbolic')})`}></span>
    </button>
  </div>
{/snippet}

{#snippet zoomEntry()}
  <div class="zoom-entry">
    <input aria-label="Custom Zoom Level" title="Custom Zoom Level" size="8" bind:value={typed} onkeydown={(e) => e.key === 'Enter' && applyTyped()} />
    <button class="adw-button circular" class:suggested={typedOk} disabled={!typedOk} aria-label="Zoom to Specified Level" title="Zoom to Specified Level" onclick={applyTyped}>
      <span class="sym" style:--icon={`url(${sym('check-plain-symbolic')})`}></span>
    </button>
  </div>
{/snippet}

{#snippet button(name: string, label: string, onclick: () => unknown, disabled = false, pressed?: boolean)}
  <button class="adw-button flat image" aria-label={label} title={label} {disabled} aria-pressed={pressed} {onclick}>
    <span class="sym" style:--icon={`url(${sym(name)})`}></span>
  </button>
{/snippet}

<svelte:document onfullscreenchange={() => (full = !!root && document.fullscreenElement === root)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="app" class:osd class:idle={!controls} bind:this={root} bind:clientWidth={width} tabindex="-1" onkeydown={keys} onmousedown={keepFocus} onpointermove={wake}>
  <div class="top" class:raised={path && !broken && !osd}>
    <HeaderBar flat controls={!full} natural={titleW}>
      {#snippet start()}{@render button(full ? 'view-restore-symbolic' : 'view-fullscreen-symbolic', 'Toggle Fullscreen', fullscreen, !path)}{/snippet}
      {#snippet title()}<span class="title" bind:this={titleEl}>{path ? basename(path) : 'Image Viewer'}</span>{/snippet}
      {#snippet end()}
        {@render button('crop-symbolic', 'Edit Image', () => {}, true)} <!-- the crop editor is not built -->
        {@render button('info-outline-symbolic', 'Image Properties', () => (props = !props), !path, props)}
        <button bind:this={mainButton} class="adw-button flat image" aria-label="Main Menu" title="Main Menu" aria-haspopup="menu" aria-expanded={menu?.anchor === mainButton} onclick={toggleMain}>
          <span class="sym" style:--icon={`url(${icon('open-menu-symbolic')})`}></span>
        </button>
      {/snippet}
    </HeaderBar>
  </div>

  {#if !path}
    <StatusPage icon={sym('org.gnome.Loupe-symbolic')} title="View and Edit Images" description="Drag and drop images here">
      <button class="adw-button pill suggested" onclick={() => void openFiles()}>Open Files…</button>
    </StatusPage>
  {:else}
    <div class="split" class:narrow={width < 590}>
      <div class="view" bind:clientWidth={view.w} bind:clientHeight={view.h}>
        {#key `${path} ${reloads}`}
          <div class="page" in:card={{ by: dir }} out:card={{ by: dir, out: true }}>
            {#if broken}
              <StatusPage icon={sym('image-missing-symbolic')} title="Could not Load Image" description="Either the image file is corrupted or it contains unsupported elements.">
                <div class="error-buttons">
                  <button class="adw-button pill suggested" disabled>More Information</button>
                  <button class="adw-button pill" onclick={() => (reloads++, show(path))}>Reload</button>
                </div>
              </StatusPage>
            {:else if node}
              <div class="scroller" bind:this={scroller} {onwheel} {oncontextmenu} {onpointerdown} {onpointermove} onpointerup={() => (grab = null)} ondblclick={fullscreen} class:grabbing={grab}>
                <div class="stage" style:width="{Math.max(view.w, outer.w)}px" style:height="{Math.max(view.h, outer.h)}px">
                  <img
                    bind:this={imgEl}
                    src={node.url}
                    alt={node.name}
                    draggable="false"
                    class:pixelated={z >= 1}
                    style:width={natural ? `${natural.w * z}px` : undefined}
                    style:height={natural ? `${natural.h * z}px` : undefined}
                    style:rotate="{deg}deg"
                    style:visibility={natural ? 'visible' : 'hidden'}
                    onload={loaded}
                    onerror={() => (failed = true)}
                  />
                </div>
              </div>
              <Scrollbar target={scroller} />
            {/if}
          </div>
        {/key}

        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="osd-box start" onpointerenter={() => (over = true)} onpointerleave={() => (over = false)}>
          {@render button('go-previous-symbolic', 'Previous Image', () => step(-1, true), at <= 0)}
          {@render button('go-next-symbolic', 'Next Image', () => step(1, true), at < 0 || at >= list.length - 1)}
        </div>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="osd-box end" onpointerenter={() => (over = true)} onpointerleave={() => (over = false)}>
          {#if zoom !== null}
            <div class="zoom-steps">
              {@render button('minus-large-symbolic', 'Zoom Out', () => zoomOut())}
              {@render button('plus-large-symbolic', 'Zoom In', () => zoomIn(), z >= MAX_ZOOM)}
            </div>
          {/if}
          {@render button('zoom-toggle-symbolic', 'Toggle Zoom', () => zoomTo(zoom === null ? fit * STEP : null), !shape, zoom !== null)}
          <button bind:this={zoomButton} class="adw-button flat image level" aria-label="Zoom to Specific Level" title="Zoom to Specific Level" aria-haspopup="menu" aria-expanded={zoomMenu} disabled={!shape} onclick={() => ((typed = percent(z)), (zoomMenu = !zoomMenu))}>
            <span class="sym" style:--icon={`url(${icon('pan-down-symbolic')})`}></span>
          </button>
        </div>
      </div>

      {#if props}
        <aside class="properties" aria-label="Image Properties">
          {#if folder}
            <div class="adw-boxed-list">
              <div class="adw-row">
                <div class="titles"><span class="subtitle dim">Folder</span><span>{basename(folder) || '/'}</span></div>
                {@render button('folder-open-symbolic', 'Open Containing Folder', () => launch('files', { path: folder, select: [path] }))}
              </div>
            </div>
          {/if}
          {#each rows as group, g (g)}
            <div class="adw-boxed-list">
              {#each group as [label, value] (label)}
                <div class="adw-row"><div class="titles"><span class="subtitle dim">{label}</span><span>{value}</span></div></div>
              {/each}
            </div>
          {/each}
        </aside>
      {/if}
    </div>
  {/if}
  {#if toast}<Toast {...toast} ondismiss={() => (toast = null)} />{/if}
</div>

{#if menu}
  <Popover anchor={menu.anchor} point={menu.point} arrow={!menu.point} align={menu.point ? 'start' : 'center'} label="Menu" menu onclose={() => ((menu = null), wake())}>
    <PopoverMenu sections={menu.sections} onclose={() => (menu = null)} />
  </Popover>
{/if}
{#if zoomMenu && zoomButton}
  <Popover anchor={zoomButton} label="Zoom" menu onclose={() => ((zoomMenu = false), wake())}>
    <PopoverMenu sections={levelMenu()} onclose={() => (zoomMenu = false)} />
  </Popover>
{/if}
{#if asking && path}
  <AlertDialog
    heading="Permanently Delete Image?"
    body={`After deleting the image “${basename(path)}” it will be permanently lost.`}
    responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'delete', label: 'Delete', appearance: 'destructive' }]}
    onresponse={remove}
  />
{/if}
{#await about then mod}
  {#if mod}
    <mod.default
      name="Image Viewer"
      {appIcon}
      developer="The GNOME Project"
      version="50.0"
      website="https://apps.gnome.org/Loupe/"
      supportUrl="https://discourse.gnome.org/tag/loupe"
      issueUrl="https://gitlab.gnome.org/GNOME/loupe/-/issues/"
      credits={[
        { title: 'Code by', people: ['Christopher Davis', 'Sophie Herold'] },
        { title: 'Design by', people: ['Allan Day', 'Jakub Steiner', 'Tobias Bernard'] },
      ]}
      copyright="Copyright © 2020–2024 Christopher Davis et al."
      license={{ name: 'GNU General Public License, version 3 or later', url: 'https://www.gnu.org/licenses/gpl-3.0.html' }}
      onclose={() => (about = null)}
    />
  {/if}
{/await}

<style>
  .app {
    --osd: rgb(240 240 240 / 75%);
    outline: none; position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--win-bg); color: var(--win-fg);
  }
  :global([data-style="dark"]) .app { --osd: rgb(0 0 0 / 65%); }
  .title { display: block; padding: 0 12px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .top { flex: none; z-index: 2; transition: opacity 200ms; }
  /* image_window.rs: ToolbarStyle::RaisedBorder, a 1px line drawn over the content, not inside the bar. */
  .top.raised { background: var(--hb-bg); box-shadow: 0 1px var(--hb-darker-shade); }
  :global(.window.backdrop) .top.raised { background: var(--win-bg); }
  /* Fullscreen: the header lies over the image in the OSD colours, and fades with the controls. */
  .osd .top { position: absolute; inset: 0 0 auto; color: rgb(255 255 255 / 90%); background: var(--osd); }
  .osd.idle .top { opacity: 0; transition-duration: 1000ms; }
  .osd.idle { cursor: none; }

  .split { position: relative; flex: 1; min-height: 0; display: flex; }
  .split.narrow { flex-direction: column; }
  /* image.rs: the image's background fills the view, #fafafb in light style and #222226 in dark. */
  .view { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; background: #fafafb; }
  :global([data-style="dark"]) .view { background: #222226; }
  .page { position: absolute; inset: 0; display: flex; }
  .scroller { position: relative; flex: 1; overflow: auto; scrollbar-width: none; outline: none; }
  .scroller.grabbing { cursor: grabbing; }
  .stage { position: relative; }
  img { position: absolute; left: 50%; top: 50%; translate: -50% -50%; max-width: none; transition: rotate 200ms cubic-bezier(.33, 1, .68, 1); }
  img.pixelated { image-rendering: pixelated; }
  .error-buttons { display: flex; flex-direction: column; align-items: center; gap: 12px; }

  /* style.css .osd-box: 12px round, 6px padding, 18px from the edges. Fades as controls.rs times it. */
  .osd-box {
    position: absolute; bottom: 0; z-index: 1; display: flex; margin: 18px; padding: 6px; border-radius: 12px;
    background: var(--osd); transition: opacity 200ms;
  }
  .osd-box.start { left: 0; gap: 6px; }
  .osd-box.end { right: 0; gap: 6px; } /* image_view.ui's margins come to 6px between all four */
  .idle .osd-box { opacity: 0; pointer-events: none; transition-duration: 1000ms; }
  .zoom-steps { display: flex; gap: 6px; }
  .level { padding-left: 0; padding-right: 0; min-width: 24px; }

  /* Properties: a 255 to 280px sidebar, or a panel under the image (316px at most) below 590sp. */
  .properties {
    flex: none; display: flex; flex-direction: column; gap: 24px; padding: 24px 12px; overflow: auto;
    width: clamp(255px, 25%, 280px); background: var(--adw-sidebar-bg); color: var(--adw-sidebar-fg);
  }
  /* image_window.ui: narrow puts it in a plain GtkRevealer, so the window colour shows, not the sidebar's. */
  .narrow .properties {
    width: auto; max-height: 316px; background: var(--win-bg); color: var(--win-fg); box-shadow: 0 -1px var(--hb-darker-shade);
  }
  /* GtkBox: each side gets its minimum, then the rest is split evenly (213 / 190 in a 450px window). */
  .narrow .view { flex: 1 1 82px; }
  .narrow .properties { flex: 1 1 59px; } /* ponytail: 59 is measured; GTK caps the image at its size first */
  .dim { opacity: .55; }

  /* The rotate row: a caption, then Loupe's own flat image buttons (24px + 5px padding), not 32px model buttons. */
  .inline-row { display: flex; align-items: center; padding: 0 12px; }
  .caption { flex: 1; margin-right: 12px; white-space: nowrap; }
  .inline { min-width: 34px; min-height: 34px; padding: 0; transition: none; }
  .zoom-entry { display: flex; align-items: center; gap: 6px; padding: 6px; }
  .zoom-entry input {
    min-width: 0; height: 34px; padding: 0 9px; border: 0; border-radius: 6px; font: inherit; color: inherit;
    background: color-mix(in srgb, currentColor 10%, transparent); outline: none;
  }
</style>
