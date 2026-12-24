<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // Document Viewer (Papers 50.2): the pages of pps-window.blp, and pps-document-view.blp.
  import { tick } from 'svelte';
  import { fs } from '../../fs/fs.svelte';
  import { basename, HOME } from '../../fs/vfs';
  import { icon } from '../../icons';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu, { type MenuSection } from '../adw/PopoverMenu.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import type { AppProps } from '../registry';
  import appIcon from './icons/org.gnome.Papers.png?url';
  import { drawPage, openPdf, pageSize, type Pdf } from './pdf';
  import PropertiesDialog from './PropertiesDialog.svelte';
  import { papers, setNight } from './settings.svelte';
  import { currentPage, docTitle, fitScale, maxScale, MIN_SCALE, place, recentre, SPACING, titles, turned, zoomIn, zoomOut, type Sizing } from './view';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const sym = (name: string) => icons[`./icons/${name}.svg`] ?? icon(name);

  let { winId, args }: AppProps = $props();
  const w = useWindow();

  type Shown = { kind: 'start' } | { kind: 'loading'; path: string } | { kind: 'error'; message: string } | { kind: 'doc'; path: string; pdf: Pdf };
  let shown = $state.raw<Shown>({ kind: 'start' });
  const pdf = $derived(shown.kind === 'doc' ? shown.pdf : null);
  const names = $derived(shown.kind === 'doc' ? titles(docTitle(shown.pdf.title), basename(shown.path)) : null);
  $effect(() => {
    w.win.title = names?.window ?? 'Document Viewer'; // no title set: GTK uses the application name
  });

  let loads = 0;
  async function load(path: string) {
    const mine = ++loads;
    shown = { kind: 'loading', path };
    try {
      const url = fs().stat(path)?.url;
      if (!url) throw new Error('File type is not supported');
      const opened = await openPdf(url);
      if (mine !== loads) return void opened.doc.destroy();
      [mode, page, sidebar] = ['automatic', 0, width > 720]; // collapsed at 720sp and less: hidden at first
      [continuous, dual, oddLeft, rtl, rotation] = [true, false, false, false, 0]; // its GSettings defaults
      shown = { kind: 'doc', path, pdf: opened };
    } catch (e) {
      if (mine === loads) shown = { kind: 'error', message: (e as Error).message };
    }
  }
  const startPath = (args as { path?: string } | undefined)?.path;
  if (startPath) void load(startPath);

  /** cmd_file_open: every document type, PDF on its own, then everything; from Documents. */
  async function openFiles() {
    menu = null;
    const { choose } = await import('../../shell/file-chooser');
    const filters = [{ name: 'All Documents', mime: 'application/pdf' }, { name: 'PDF Documents', mime: 'application/pdf' }, { name: 'All Files', mime: null }];
    const answer = await choose(winId, { mode: 'open-files', filters, filter: 0, folder: `${HOME}/Documents` });
    const [first, ...rest] = answer?.paths ?? [];
    if (!first) return;
    if (shown.kind === 'doc') void launch('document-viewer', { path: first }); // a document stays in its window
    else void load(first);
    for (const path of rest) void launch('document-viewer', { path });
  }

  // ---- the pages ----------------------------------------------------------
  let width = $state(0);
  let viewEl = $state<HTMLElement>();
  let view = $state({ w: 0, h: 0 });
  let mode = $state<Sizing>('automatic');
  let scale = $state(1);
  let page = $state(0);
  const night = $derived(papers.night);
  // set_night_mode: the pages inverted, and the whole app forced dark.
  $effect(() => {
    w.win.style = night ? 'dark' : undefined;
  });
  let sidebar = $state(false);
  let sidebarPage = $state<'thumbnails' | 'annotations'>('thumbnails'); // a PDF has both; Outline needs one in it
  // The document model: its layout and rotation (doc.continuous, doc.dual-page, doc.dual-odd-left, doc.rtl).
  let continuous = $state(true);
  let dual = $state(false);
  let oddLeft = $state(false);
  let rtl = $state(false);
  let rotation = $state(0);
  const pages = $derived(pdf ? pdf.sizes.map((s) => turned(s, rotation)) : []);
  const biggest = $derived(pages.length ? { w: Math.max(...pages.map((s) => s.w)), h: Math.max(...pages.map((s) => s.h)) } : null);
  $effect(() => {
    if (biggest && mode !== 'free' && view.w > 0) scale = fitScale(mode, biggest, view, dual && pages.length > 1);
  });
  const sizes = $derived(pages.map((s) => pageSize(s, scale)));
  const laid = $derived(place(sizes, { continuous, dual, oddLeft, rtl }, view, page));

  // Every page is drawn again at each size: a long PDF would want only the ones in view.
  let canvases = $state<HTMLCanvasElement[]>([]);
  $effect(() => {
    if (pdf) laid.boxes.forEach((b, i) => b && canvases[i] && void drawPage(pdf, i, canvases[i], b.w, rotation));
  });
  let thumbs = $state<HTMLCanvasElement[]>([]);
  $effect(() => {
    if (pdf && sidebar) thumbs.forEach((c, i) => c && void drawPage(pdf, i, c, 180, rotation));
  });

  const onscroll = () => viewEl && continuous && (page = currentPage(laid.boxes, viewEl.scrollTop, viewEl.clientHeight));
  async function goTo(n: number) {
    if (!pdf || !viewEl) return;
    page = Math.max(0, Math.min(n, pdf.sizes.length - 1));
    await tick();
    viewEl.scrollTop = continuous ? laid.boxes[page]!.y - SPACING : 0;
  }
  /** A zoom keeps what is at the middle of the view there. */
  async function zoomTo(next: number) {
    if (!viewEl) return;
    const [w, h] = [laid.w, laid.h];
    [mode, scale] = ['free', next];
    await tick();
    viewEl.scrollLeft = recentre(viewEl.scrollLeft, w, viewEl.clientWidth, laid.w);
    viewEl.scrollTop = recentre(viewEl.scrollTop, h, viewEl.clientHeight, laid.h);
  }
  const largest = $derived(biggest ? maxScale(biggest) : 1);

  // ---- the page entry (PpsPageSelector) -----------------------------------
  let entry = $state<HTMLInputElement>();
  let typed = $state<string | null>(null);
  function enterPage(e: KeyboardEvent) {
    if (e.key === 'Escape') (typed = null), viewEl?.focus();
    if (e.key !== 'Enter' || typed === null) return;
    const n = Number.parseInt(typed.replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10)), 10);
    typed = null;
    if (n >= 1 && n <= (pdf?.sizes.length ?? 0)) goTo(n - 1);
  }

  // ---- menus --------------------------------------------------------------
  let menu = $state<{ anchor: HTMLElement; sections: MenuSection[]; point?: { x: number; y: number } } | null>(null);
  // view-popup-menu over the page: nothing is selected, so Copy and the markup kinds are off.
  const COLOURS = [ // annot-color: the dots in Yaru's colours, the markup in Papers' own hex
    ['yellow', '#faa82f', '#f5c211'], ['orange', '#ed764d', '#ff7800'], ['red', '#de374c', '#ed333b'],
    ['purple', '#762572', '#c061cb'], ['blue', '#19b6ee', '#3584e4'], ['green', '#34b948', '#33d17a'],
  ] as const;
  let colour = $state<(typeof COLOURS)[number][0]>('yellow');
  const markColour = $derived(COLOURS.find(([n]) => n === colour)![2]);
  const viewItems: MenuSection[] = [
    [{ label: 'Copy', disabled: true }, { label: 'Select All' }],
    markups,
    [{ label: 'Add Text Annotation', accel: 'S' }],
  ];
  function oncontextmenu(e: MouseEvent) {
    e.preventDefault();
    menu = { anchor: e.currentTarget as HTMLElement, sections: viewItems, point: { x: e.clientX, y: e.clientY } };
  }
  let mainButton = $state<HTMLElement>();
  let docButton = $state<HTMLElement>();
  // Not built yet, as in the rest: they look as the real ones do and a click only closes the menu.
  let properties = $state(false);
  let about = $state<Promise<typeof import('../adw/AboutDialog.svelte')> | null>(null);
  const appItems: MenuSection = [
    { label: 'Keyboard Shortcuts', accel: 'Ctrl+?' },
    { label: 'Help', accel: 'F1' },
    { label: 'About Document Viewer', onactivate: () => (about = import('../adw/AboutDialog.svelte')) },
  ];
  const mainMenu = (): MenuSection[] => [
    [{ label: 'Open…', accel: 'Ctrl+O', onactivate: () => void openFiles() }],
    [{ label: 'Night Mode', accel: 'Ctrl+I', checked: night, onactivate: () => setNight(!night) }],
    appItems,
  ];
  const docMenu = (): MenuSection[] => [
    [{ label: 'Print…', accel: 'Ctrl+P' }, { label: 'Fullscreen', accel: 'F11' }, { label: 'Present as Slideshow', accel: 'F5' }],
    [{ label: 'Sign Digitally…', accel: 'Ctrl+Alt+S' }],
    [
      { label: 'Open a Copy', accel: 'Shift+Ctrl+N', onactivate: () => shown.kind === 'doc' && void launch('document-viewer', { path: shown.path }) },
      { label: 'Open With…', accel: 'Shift+Ctrl+O' },
      { label: 'Save As…' },
    ],
    [
      { label: 'Continuous', accel: 'C', checked: continuous, onactivate: () => (continuous = !continuous) },
      { label: 'Dual', accel: 'D', checked: dual, onactivate: () => (dual = !dual) },
      { label: 'Odd Pages Left', accel: 'O', checked: oddLeft, disabled: !dual, onactivate: () => (oddLeft = !oddLeft) }, // on only in dual
      { label: 'Right to Left Document', checked: rtl, onactivate: () => (rtl = !rtl) },
    ],
    [{ label: 'Rotate ⤵\uFE0E', accel: 'Ctrl+Right', onactivate: () => (rotation = (rotation + 90) % 360) }],
    [{ label: 'Document Properties', accel: 'Alt+Return', onactivate: () => (properties = true) }],
  ];
  const toggle = (anchor: HTMLElement | undefined, sections: () => MenuSection[]) =>
    (menu = menu?.anchor === anchor || !anchor ? null : { anchor, sections: sections() });

  const toggleMain = () => toggle(mainButton, shown.kind === 'doc' ? mainMenu : () => [appItems]);

  // ---- keys (pps-document-view.blp's ShortcutController, pps-view.c bindings) ----
  function keys(e: KeyboardEvent) {
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (ctrl && k.toLowerCase() === 'o') return e.preventDefault(), void openFiles();
    if (k === 'F10' && !e.shiftKey) return e.preventDefault(), toggleMain();
    if (!pdf || (e.target as HTMLElement).closest('input')) return;
    const act = (fn: () => void) => (e.preventDefault(), fn());
    if (ctrl && k.toLowerCase() === 'i') act(() => setNight(!night));
    else if (ctrl && k.toLowerCase() === 'l') act(() => entry?.select());
    else if (k === 'F9') act(() => (sidebar = !sidebar));
    else if (e.altKey && k === 'Enter') act(() => (properties = true));
    else if ((k === 'n' && !ctrl) || (ctrl && k === 'PageDown')) act(() => goTo(page + 1));
    else if ((k === 'p' && !ctrl) || (ctrl && k === 'PageUp')) act(() => goTo(page - 1));
    else if (e.shiftKey && k === 'PageDown') act(() => goTo(page + 10));
    else if (e.shiftKey && k === 'PageUp') act(() => goTo(page - 10));
    else if (ctrl && k === 'Home') act(() => goTo(0));
    else if (ctrl && k === 'End') act(() => goTo(pdf.sizes.length - 1));
    else if (['+', '='].includes(k)) act(() => void zoomTo(zoomIn(scale, largest)));
    else if (k === '-') act(() => void zoomTo(zoomOut(scale)));
    else if (ctrl && k === '0') act(() => void zoomTo(1));
    else if (!ctrl && k === 'w') act(() => (mode = 'fit-width'));
    else if (!ctrl && k === 'f') act(() => (mode = 'fit-page'));
    else if (!ctrl && k === 'a') act(() => (mode = 'automatic'));
    else if (!ctrl && k === 'c') act(() => (continuous = !continuous));
    else if (!ctrl && k === 'd') act(() => (dual = !dual));
    else if (!ctrl && k === 'o' && dual) act(() => (oddLeft = !oddLeft));
    else if (ctrl && k === 'ArrowRight') act(() => (rotation = (rotation + 90) % 360));
    else if (ctrl && k === 'ArrowLeft') act(() => (rotation = (rotation + 270) % 360));
  }
</script>

{#snippet mainMenuButton()}
  <button bind:this={mainButton} class="adw-button flat image" aria-label="Main Menu" title="Main Menu" aria-haspopup="menu" aria-expanded={menu?.anchor === mainButton} onclick={toggleMain}>
    <span class="sym" style:--icon={`url(${icon('open-menu-symbolic')})`}></span>
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="app" bind:clientWidth={width} onkeydown={keys} onmousedown={keepFocus}>
  {#if shown.kind !== 'doc'}
    <HeaderBar flat>
      {#snippet end()}{#if shown.kind !== 'loading'}{@render mainMenuButton()}{/if}{/snippet}
    </HeaderBar>
    {#if shown.kind === 'start'}
      <StatusPage icon={sym('x-office-document-symbolic')} title="Open a Document" description="Drag and drop documents here">
        <button class="adw-button pill suggested" onclick={() => void openFiles()}>Open…</button>
      </StatusPage>
    {:else if shown.kind === 'loading'}
      <StatusPage title="Loading Document" description={`file://${shown.path}`}>
        <button class="adw-button pill" onclick={() => (loads++, (shown = { kind: 'start' }))}>Cancel</button>
      </StatusPage>
    {:else}
      <StatusPage icon={sym('dialog-error-symbolic')} title="Unable to Open Document" description={shown.message}>
        <button class="adw-button pill suggested" onclick={() => void openFiles()}>Open Other File…</button>
      </StatusPage>
    {/if}
  {:else if pdf && names}
    <div class="split" class:collapsed={width <= 720}>
      {#if sidebar}
        <aside class="sidebar" style:width="{Math.min(300, Math.max(210, width * 0.25))}px">
          <HeaderBar flat controls={false}>
            {#snippet start()}
              <!-- Its find sidebar is not built yet: the button is there as on Ubuntu. -->
              <button class="adw-button flat image" aria-label="Search" title="Search" aria-pressed="false">
                <span class="sym" style:--icon={`url(${sym('edit-find-symbolic')})`}></span>
              </button>
            {/snippet}
            {#snippet title()}<span class="title">Document Viewer</span>{/snippet}
            {#snippet end()}{@render mainMenuButton()}{/snippet}
          </HeaderBar>
          {#if sidebarPage === 'annotations'}
            <StatusPage compact icon={sym('chat-bubble-text-symbolic')} title="No Annotations" />
          {:else}
          <div class="thumbnails" role="listbox" aria-label="Thumbnails">
            {#each pdf.sizes as s, i (i)}
              <div class="thumb" class:selected={i === page} role="option" tabindex="-1" aria-selected={i === page} aria-label="Page {i + 1}" onclick={() => goTo(i)} onkeydown={(e) => e.key === 'Enter' && goTo(i)}>
                <canvas bind:this={thumbs[i]} class:night style:width="180px" style:aspect-ratio="{pages[i].w} / {pages[i].h}"></canvas>
                <span class="label">{i + 1}</span>
              </div>
            {/each}
          </div>
          {/if}
          <div class="switcher">
            {#each [['thumbnails', 'Thumbnails', 'grid-large-symbolic'], ['annotations', 'Annotations', 'chat-bubble-text-symbolic']] as const as [name, label, glyph] (name)}
              <button class="adw-button flat image" aria-label={label} title={label} aria-pressed={sidebarPage === name} onclick={() => (sidebarPage = name)}>
                <span class="sym" style:--icon={`url(${sym(glyph)})`}></span>
              </button>
            {/each}
          </div>
        </aside>
      {/if}
      <section class="content">
        <HeaderBar flat>
          {#snippet start()}
            <button class="adw-button flat image" aria-label="Toggle Sidebar" title="Toggle Sidebar" aria-pressed={sidebar} onclick={() => (sidebar = !sidebar)}>
              <span class="sym" style:--icon={`url(${sym('sidebar-show-symbolic')})`}></span>
            </button>
          {/snippet}
          {#snippet title()}
            <div class="window-title">
              <span class="title">{names.title}</span>
              {#if names.subtitle}<span class="subtitle">{names.subtitle}</span>{/if}
            </div>
          {/snippet}
          {#snippet end()}
            {#if width > 540}
              <div class="page-selector numeric" title="Page Count">
                <input
                  bind:this={entry}
                  aria-label="Current Page"
                  style:width="{Math.min(12, String(pdf.sizes.length).length) + 2}ch"
                  value={typed ?? String(page + 1)}
                  oninput={(e) => (typed = e.currentTarget.value)}
                  onkeydown={enterPage}
                  onblur={() => (typed = null)}
                />
                <span class="of">of {pdf.sizes.length}</span>
              </div>
            {/if}
            <button bind:this={docButton} class="adw-button flat image" aria-label="Document Menu" title="Document Menu" aria-haspopup="menu" aria-expanded={menu?.anchor === docButton} onclick={() => toggle(docButton, docMenu)}>
              <span class="sym" style:--icon={`url(${sym('view-more-symbolic')})`}></span>
            </button>
          {/snippet}
        </HeaderBar>
        <div class="view-wrap" bind:clientWidth={view.w} bind:clientHeight={view.h}>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="view" bind:this={viewEl} {onscroll} {oncontextmenu} tabindex="0" role="document" aria-label={names.title}>
            <div class="area" style:width="{laid.w}px" style:height="{laid.h}px">
              {#each laid.boxes as b, i (i)}
                {#if b}
                  <div class="page card" class:night style:left="{b.x}px" style:top="{b.y}px" style:width="{b.w}px" style:height="{b.h}px" aria-label="Page {i + 1}">
                    <canvas bind:this={canvases[i]}></canvas>
                  </div>
                {/if}
              {/each}
            </div>
          </div>
          <Scrollbar target={viewEl} />
          <div class="zoom-overlay">
            {#if mode !== 'automatic'}
              <button class="adw-button circular card fit" aria-label="Fit Automatically" title="Fit Automatically" onclick={() => (mode = 'automatic')}>
                <span class="sym" style:--icon={`url(${sym('zoom-fit-best-symbolic')})`}></span>
              </button>
            {/if}
            <button class="adw-button circular card" aria-label="Zoom In" title="Zoom In" disabled={scale >= largest} onclick={() => void zoomTo(zoomIn(scale, largest))}>
              <span class="sym" style:--icon={`url(${sym('zoom-in-symbolic')})`}></span>
            </button>
            <button class="adw-button circular card" aria-label="Zoom Out" title="Zoom Out" disabled={scale <= MIN_SCALE} onclick={() => void zoomTo(zoomOut(scale))}>
              <span class="sym" style:--icon={`url(${sym('zoom-out-symbolic')})`}></span>
            </button>
          </div>
          <!-- annot_toolbar: its drawing tools are not built yet, the button is there as on Ubuntu. -->
          <div class="annot card">
            <button class="adw-button flat circular" aria-label="Edit Document" title="Edit Document">
              <span class="sym" style:--icon={`url(${sym('document-edit-symbolic')})`}></span>
            </button>
          </div>
        </div>
      </section>
    </div>
  {/if}
</div>

{#snippet markups()}
  <div class="markups" style:--mark={markColour}>
    <div class="kinds">
      {#each [['Highlight (h)', 'text-highlight'], ['Strikethrough (k)', 'text-strikethrough'], ['Underline (u)', 'text-underline'], ['Squiggly (q)', 'text-squiggly']] as [label, glyph] (label)}
        <button class={['adw-button flat image', glyph === 'text-highlight' && 'highlight']} aria-label={label} title={label} aria-pressed="false" disabled>
          <span class="sym" style:--icon={`url(${sym(`${glyph}-symbolic`)})`}></span>
        </button>
      {/each}
    </div>
    <div class="dots">
      {#each COLOURS as [name, dot] (name)}
        <button class="dot" aria-label={name} aria-pressed={colour === name} style:--dot={dot} onclick={() => (colour = name)}></button>
      {/each}
    </div>
  </div>
{/snippet}

{#if menu}
  <Popover anchor={menu.anchor} point={menu.point} arrow={!menu.point} align={menu.point ? 'start' : 'center'} label="Menu" menu onclose={() => (menu = null)}>
    <PopoverMenu sections={menu.sections} onclose={() => (menu = null)} />
  </Popover>
{/if}
{#if properties && pdf && shown.kind === 'doc'}
  <PropertiesDialog {pdf} path={shown.path} {sym} onclose={() => (properties = false)} />
{/if}
{#await about then mod}
  {#if mod}
    <!-- application.rs show_about: AdwAboutDialog from its metainfo, then its own credits -->
    <mod.default
      name="Document Viewer"
      {appIcon}
      developer="The GNOME Project"
      version="50.2"
      releaseNotes
      website="https://apps.gnome.org/Papers"
      issueUrl="https://gitlab.gnome.org/GNOME/papers/-/issues"
      credits={[
        {
          title: 'Code by',
          people: [
            'Martin Kretzschmar', 'Jonathan Blandford', 'Marco Pesenti Gritti', 'Nickolay V. Shmyrev', 'Bryan Clark',
            'Carlos Garcia Campos', 'Wouter Bolsterlee', 'Christian Persch', 'Germán Poo-Caamaño', 'Qiu Wenbo',
            'Pablo Correa Gómez', 'Markus Göllnitz',
          ],
        },
        { title: 'Documented by', people: ['Nickolay V. Shmyrev', 'Phil Bull', 'Tiffany Antpolski'] },
      ]}
      copyright="© 1996–2025 The Papers authors"
      license={{ name: 'GNU General Public License, version 2 or later', url: 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html' }}
      onclose={() => (about = null)}
    />
  {/if}
{/await}

<style>
  .app { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .title { font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .split { position: relative; flex: 1; min-height: 0; display: flex; }
  /* AdwOverlaySplitView: pinned beside the content, or over it once collapsed (720sp and less). */
  .sidebar { flex: none; display: flex; flex-direction: column; min-height: 0; background: var(--adw-sidebar-bg); color: var(--adw-sidebar-fg); }
  .collapsed .sidebar { position: absolute; inset: 0 auto 0 0; z-index: 2; box-shadow: 0 0 0 1px rgb(0 0 6 / 7%), 0 2px 8px rgb(0 0 6 / 15%); }
  .content { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .window-title { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .subtitle { font-size: .8333em; opacity: .55; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* PpsSidebarThumbnails: one column of 180px pages, each over its label in italics (papers.css). */
  .thumbnails { flex: 1; min-height: 0; overflow: auto; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .thumb { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 12px 6px; border-radius: 12px; cursor: default; }
  .thumb:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .thumb.selected { background: color-mix(in srgb, currentColor 10%, transparent); }
  .thumb canvas { display: block; min-width: 60px; background: #fff; border: 1px solid var(--adw-shade); border-radius: 6px; }
  .thumb .label { font-style: italic; }
  /* AdwInlineViewSwitcher at the bottom: icons only, flat, 6px in. */
  .switcher { display: flex; margin: 6px; }
  .switcher button { flex: 1; }

  /* PpsPageSelector: the entry, and "of N" dimmed beside it. */
  .page-selector { display: flex; align-items: center; gap: 6px; margin-inline-end: 6px; }
  .page-selector input {
    min-width: 0; height: 34px; padding: 0 6px; border: 0; border-radius: 6px; text-align: end; font: inherit; font-variant-numeric: tabular-nums;
    background: color-mix(in srgb, currentColor 10%, transparent); color: inherit; outline: none;
  }
  .page-selector input:focus { box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 50%, transparent); }
  .of { min-width: 5ch; opacity: .55; font-variant-numeric: tabular-nums; }

  /* pps-view: pages 12px apart and 12px from the edges, centred. */
  .view-wrap { position: relative; flex: 1; min-height: 0; display: flex; }
  .view { flex: 1; overflow: auto; scrollbar-width: none; outline: none; }
  .area { position: relative; }
  /* annot_menu_child: four flat kinds sharing 210px 12px apart, then 24px dots 6px apart under them. */
  .markups { display: flex; flex-direction: column; gap: 12px; padding: 6px; }
  .kinds { display: flex; gap: 12px; }
  .kinds button { flex: 1; }
  /* #text-highlight > image: the colour behind the icon, as wide as the button's 5px padding leaves. */
  .highlight { background: linear-gradient(var(--mark), var(--mark)) center / calc(100% - 10px) 16px no-repeat; }
  .dots { display: flex; gap: 6px; justify-content: center; }
  /* .color-button: a 24px dot inside 3px of room, ringed 3px when chosen. */
  .dot { width: 30px; height: 30px; padding: 3px; border-radius: 9999px; background: var(--dot); background-clip: content-box; }
  .dot[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--dot); }
  .card {
    background: #fff;
    box-shadow: 0 0 0 1px rgb(0 0 6 / 3%), 0 1px 3px 1px rgb(0 0 6 / 7%), 0 2px 6px 2px rgb(0 0 6 / 3%);
  }
  .page { position: absolute; border-radius: 0; } /* papers.css: square corners */
  .page canvas { display: block; width: 100%; height: 100%; }
  /* Night mode (.inverted): the page goes black and its colours turn round. */
  .page.night { background: #000; }
  canvas.night, .page.night canvas { filter: invert(1) hue-rotate(180deg); }

  /* zoom_toolbar: 40px round cards 9px apart, 18px in, 70px up, and a 1px spacer under it and over Zoom In. */
  .zoom-overlay { position: absolute; right: 18px; bottom: 80px; display: flex; flex-direction: column; align-items: end; gap: 9px; }
  .zoom-overlay .card, .annot { width: 40px; height: 40px; border-radius: 9999px; color: var(--win-fg); background: var(--card); }
  .fit { margin-bottom: 10px; }
  /* annot_toolbar: a .box-circular card 18px in, and 2px more from the bottom. */
  .annot { position: absolute; right: 18px; bottom: 20px; display: grid; place-items: center; }
</style>
