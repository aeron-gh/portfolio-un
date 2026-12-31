<svelte:options css="injected" />

<script lang="ts">
  // Help (Yelp 49.0): yelp-window.ui, yelp-window.c and yelp-search-entry.ui, showing the Ubuntu Desktop Guide.
  import { tick, untrack } from 'svelte';
  import { currentStyle } from '../../system/settings.svelte';
  import { useWindow } from '../../wm/window-context';
  import { close, launch } from '../../wm/wm.svelte';
  import AboutDialog from '../adw/AboutDialog.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu, { type MenuItem, type MenuSection } from '../adw/PopoverMenu.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import { icon as themed } from '../icons';
  import type { AppProps } from '../registry';
  import { openUrl } from '../web';
  import { byIcon, completions, load, neighbours, pageOf, target, type Book } from './book';
  import appIcon from '../../shell/dock-icons/256/org.gnome.Yelp.png?url';
  import PageView, { type Spot } from './PageView.svelte';
  import { addMark, prefs, removeMark, setZoom } from './session.svelte';
  import WebBars from './WebBars.svelte';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const sym = (name: string) => icons[`./icons/${name}.svg`] ?? themed(name);

  let { winId, args }: AppProps = $props();
  const w = useWindow();
  const dark = $derived(currentStyle() === 'dark');
  let width = $state(960);
  const narrow = $derived(width <= 400); // the AdwBreakpoint
  let heading = $state<HTMLElement>();
  let titleWidth = $state(0);
  $effect(() => {
    if (!heading || !page) return;
    const lines = heading.querySelectorAll<HTMLElement>('span > span'); // the texts, not cut short yet
    void document.fonts.ready.then(() => (titleWidth = Math.max(...[...lines].map((line) => line.offsetWidth)) + 24));
  });

  let book = $state.raw<Book>();
  load().then((b) => (book = b), () => {});

  // ---- the pages seen in this window ----
  type Step = { id: string; hash: string; scroll: number };
  const first = () => (args as { page?: string } | undefined)?.page ?? 'index';
  const stepTo = (href: string): Step => ({ ...(target(`xref:${href}`) ?? { id: href, hash: '' }), scroll: 0 });
  let steps = $state.raw<Step[]>([stepTo(untrack(first))]);
  let at = $state(0);
  const step = $derived(steps[at]);
  const page = $derived(book && pageOf(book.pages, step.id));
  const root = $derived(book?.pages.index.title);
  const near = $derived(page ? neighbours(page.html) : {});
  const entry = $derived({ html: page?.html ?? '', hash: step.hash, scroll: step.scroll });
  let scroller = $state<HTMLElement>();

  function leave() {
    step.scroll = scroller?.scrollTop ?? 0; // a page gone back to is where it was
    find = null;
  }
  function go(next: Step) {
    leave();
    steps = [...steps.slice(0, at + 1), next];
    at += 1;
    searching = false; // view_loaded, and stop-search for a page of results
  }
  function turn(by: -1 | 1) {
    if (!steps[at + by]) return;
    leave();
    at += by;
  }
  let asked = untrack(() => args);
  $effect(() => {
    if (args === asked) return;
    asked = args;
    untrack(() => go(stepTo(first())));
  });

  function follow(href: string, own = false) {
    const to = target(href, step.id);
    if (to) own ? void launch('help', { page: `${to.id}#${to.hash}` }) : go({ ...to, scroll: 0 });
    else if (/^https?:/.test(href)) openUrl(href);
    else if (href.startsWith('apt:')) void launch('app-center', { search: href.slice(4) });
    else go({ id: href, hash: '', scroll: 0 });
  }

  // ---- search (yelp-search-entry.c) ----
  let searching = $state(false);
  let query = $state('');
  let listed = $state(false);
  let chosen = $state(-1); // Down moves the keyboard from the entry into the list
  let bar = $state<HTMLElement>();
  const hits = $derived(book && query ? completions(book.pages, query, prefs.marks) : []);
  function openSearch(on = true) {
    searching = on;
    listed = false;
    if (!on) return;
    finding = false;
    find = null;
    void tick().then(() => bar?.querySelector('input')?.focus());
  }
  function choose(i: number) {
    listed = false;
    go({ id: hits[i]?.id ?? `search=${query}`, hash: '', scroll: 0 });
    void tick().then(focusPage);
  }
  function searchKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      openSearch(false);
      focusPage();
    } else if (e.key === 'Enter' && query) choose(listed ? Math.max(0, chosen) : hits.length);
    else if (listed && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      chosen = Math.min(hits.length, Math.max(-1, chosen + (e.key === 'ArrowDown' ? 1 : -1)));
    } else return;
    e.stopPropagation();
  }

  // ---- Find in Page ----
  let finding = $state(false);
  let wanted = $state('');
  let find = $state.raw<{ text: string; at: number } | null>(null);
  let findBar = $state<HTMLElement>();
  const seek = (by: number) => (find = find ? { ...find, at: find.at + by } : { text: wanted, at: 0 });
  function openFind() {
    openSearch(false);
    finding = true;
    void tick().then(() => findBar?.querySelector('input')?.focus());
  }
  function closeFind() {
    finding = false;
    find = null;
    focusPage();
  }
  function findKey(e: KeyboardEvent) {
    if (e.key === 'Escape') closeFind();
    else if (e.key === 'Enter') seek(1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const focusPage = () => scroller?.focus({ preventScroll: true });

  // ---- Ctrl+L: the page's address in place of the title ----
  let address = $state<string | null>(null);
  function selectAddress(input: HTMLInputElement) {
    input.focus();
    input.setSelectionRange(input.value.indexOf(':') + 1, input.value.length);
  }
  function addressKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.stopPropagation();
    const to = address;
    address = null;
    if (e.key === 'Enter' && to) follow(to);
    focusPage();
  }

  // ---- menus ----
  let app = $state<HTMLElement>();
  let menuButton = $state<HTMLElement>();
  let marksButton = $state<HTMLElement>();
  let menu = $state(false);
  let marking = $state(false);
  let about = $state(false);
  let spot = $state.raw<Spot | null>(null);
  const marks = $derived(book ? prefs.marks.map((id) => ({ id, ...pageOf(book!.pages, id) })).sort(byIcon) : []);
  const sections: MenuSection[] = $derived([
    [
      { label: 'New Window', accel: 'Ctrl+N', onactivate: () => void launch('help') },
      { label: 'Find in Page…', accel: 'Ctrl+F', onactivate: () => void tick().then(openFind) },
      { label: 'Print…', accel: 'Ctrl+P' }, // ponytail: the print dialog is not built
    ],
    [
      { label: 'Previous Page', accel: 'Ctrl+Page Up', disabled: !near.previous, onactivate: () => follow(near.previous!) },
      { label: 'Next Page', accel: 'Ctrl+Page Down', disabled: !near.next, onactivate: () => follow(near.next!) },
    ],
    zoomRow,
    [{ label: 'All Help', onactivate: () => go({ id: 'help-list:', hash: '', scroll: 0 }) }],
    [{ label: 'About Help', onactivate: () => (about = true) }],
  ]);
  /** view_populate_context_menu. An empty spot has no menu. */
  function spotMenu(s: Spot): MenuSection[] {
    const copy = (text: string) => () => void navigator.clipboard?.writeText(text).catch(() => {});
    const { link, image, selection } = s;
    const forLink: MenuItem[] = !link
      ? []
      : link.startsWith('apt:') || link.startsWith('install:')
        ? [{ label: 'Install Packages', onactivate: () => follow(link) }]
        : [
            { label: 'Open Link', onactivate: () => follow(link) },
            /^https?:/.test(link) ? { label: 'Copy Link Location', onactivate: copy(link) } : { label: 'Open Link in New Window', onactivate: () => follow(link, true) },
          ];
    const forImage: MenuItem[] = image ? [{ label: 'Save Image As…' }] : []; // ponytail: the file dialog is not built
    const forText: MenuItem[] = selection ? [{ label: 'Copy Text', onactivate: copy(selection) }] : [];
    return [forLink, forImage, forText].filter((s) => s.length);
  }

  // ---- keys (yelp_window_class_init and yelp-application.c) ----
  function keys(e: KeyboardEvent) {
    const [ctrl, k] = [e.ctrlKey && !e.altKey, e.key.toLowerCase()];
    if (e.altKey && !e.ctrlKey && k === 'arrowleft') turn(-1);
    else if (e.altKey && !e.ctrlKey && k === 'arrowright') turn(1);
    else if (k === 'f10' && !e.shiftKey) menu = !menu;
    else if (!ctrl) return;
    else if (k === 'f') openFind();
    else if (k === 's') openSearch();
    else if (k === 'n') void launch('help');
    else if (k === 'w') close(winId);
    else if (k === 'l') address = /^[\w-]+:/.test(step.id) ? step.id : `help:gnome-help${step.id === 'index' ? '' : `/${step.id}`}`;
    else if (k === '+' || k === '=') setZoom(prefs.zoom + 0.1);
    else if (k === '-') setZoom(prefs.zoom - 0.1);
    else if (k === 'pageup') near.previous && follow(near.previous);
    else if (k === 'pagedown') near.next && follow(near.next);
    else if (k !== 'p') return;
    e.preventDefault();
    e.stopPropagation();
  }
  /** The mouse's own Back and Forward buttons (window_button_press). */
  function sideButton(e: MouseEvent) {
    if (e.button !== 3 && e.button !== 4) return;
    e.preventDefault();
    turn(e.button === 3 ? -1 : 1);
  }

  $effect(() => {
    w.win.title = page?.title ?? 'Help';
  });
  $effect(() => {
    if (scroller && app!.closest('.window')!.contains(document.activeElement)) focusPage(); // the guide came after its window
  });
</script>

{#snippet back()}
  <button class="adw-button flat image" aria-label="Back" title="Back" disabled={at === 0} onclick={() => turn(-1)}>
    <span class="sym" style:--icon={`url(${sym('go-previous-symbolic')})`}></span>
  </button>
  <button class="adw-button flat image" aria-label="Forward" title="Forward" disabled={at === steps.length - 1} onclick={() => turn(1)}>
    <span class="sym" style:--icon={`url(${sym('go-next-symbolic')})`}></span>
  </button>
{/snippet}
{#snippet bookmarks()}
  <button bind:this={marksButton} class="adw-button flat image" aria-label="Bookmarks" title="Bookmarks" aria-haspopup="dialog" aria-expanded={marking} onclick={() => (marking = !marking)}>
    <span class="sym" style:--icon={`url(${sym('user-bookmarks-symbolic')})`}></span>
  </button>
{/snippet}
{#snippet zoomRow()}
  <div class="zoom">
    <button class="adw-button flat circular" aria-label="Shrink Text" title="Shrink Text" disabled={prefs.zoom <= 0.5} onclick={() => setZoom(prefs.zoom - 0.1)}>
      <span class="sym" style:--icon={`url(${sym('zoom-out-symbolic')})`}></span>
    </button>
    <button class="adw-button flat text numeric" title="Reset Size" onclick={() => setZoom(1)}>{Math.round(prefs.zoom * 100)}%</button>
    <button class="adw-button flat circular" aria-label="Enlarge Text" title="Enlarge Text" disabled={prefs.zoom >= 4} onclick={() => setZoom(prefs.zoom + 0.1)}>
      <span class="sym" style:--icon={`url(${sym('zoom-in-symbolic')})`}></span>
    </button>
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="app" tabindex="-1" bind:this={app} bind:clientWidth={width} onkeydown={keys} onmousedown={keepFocus} onmouseup={sideButton}>
  <div class="top">
    <HeaderBar flat natural={address === null ? titleWidth : Math.floor(width / 2)}>
      {#snippet start()}{#if !narrow}{@render back()}{/if}{/snippet}
      {#snippet title()}
        {#if address !== null}
          <!-- svelte-ignore a11y_autofocus -->
          <input class="address" aria-label="Address" style:width="{Math.floor(width / 2)}px" bind:value={address} use:selectAddress onkeydown={addressKey} />
        {:else}
          <div class="window-title" bind:this={heading}>
            <span class="title"><span>{page?.title ?? 'Help'}</span></span>
            {#if page && root !== page.title}<span class="subtitle"><span>{root}</span></span>{/if}
          </div>
        {/if}
      {/snippet}
      {#snippet end()}
        {#if !narrow}{@render bookmarks()}{/if}
        <button class="adw-button flat image" aria-label="Search (Ctrl+S)" title="Search (Ctrl+S)" aria-pressed={searching} onclick={() => openSearch(!searching)}>
          <span class="sym" style:--icon={`url(${sym('edit-find-symbolic')})`}></span>
        </button>
        <button bind:this={menuButton} class="adw-button flat image" aria-label="Menu" title="Menu" aria-haspopup="menu" aria-expanded={menu} onclick={() => (menu = !menu)}>
          <span class="sym" style:--icon={`url(${sym('open-menu-symbolic')})`}></span>
        </button>
      {/snippet}
    </HeaderBar>
    <div class="searchbar" class:open={searching} inert={!searching}>
      <div class="room">
        <div class="clamp" bind:this={bar}>
          <SearchEntry chars={20} placeholder="" clear={false} bind:value={query} oninput={() => ((listed = !!query), (chosen = -1))} onkeydown={searchKey} />
          {#if listed && searching}
            <!-- ponytail: inside the window, where GTK's popover could reach past a very low one -->
            <div class="completions" role="listbox" aria-label="Search">
              {#each hits as hit, i (hit.id)}
                <button class="hit" role="option" tabindex="-1" aria-selected={i === chosen} onclick={() => choose(i)}>
                  <span class="sym" style:--icon={`url(${sym(hit.icon ? `yelp-page-${hit.icon}-symbolic` : 'yelp-page-symbolic')})`}></span>
                  <span class="name">{hit.title}</span>
                  <span class="sym" class:none={!hit.marked} style:--icon={`url(${sym('user-bookmarks-symbolic')})`}></span>
                  <span class="about">{hit.desc ?? ''}</span>
                </button>
              {/each}
              <button class="hit" role="option" tabindex="-1" aria-selected={chosen === hits.length} onclick={() => choose(hits.length)}>
                <span class="sym" style:--icon={`url(${sym('edit-find-symbolic')})`}></span>
                <span class="name">Search for “{query}”</span><span></span>
                <span class="about">Browse all search results</span>
              </button>
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
  <div class="view">
    {#if book && page}
      <PageView {entry} style={book.style} {dark} zoom={prefs.zoom} {find} label={page.title} name="help-{winId}" bind:scroller onlink={follow} onmenu={(s) => (spot = s)} />
      <WebBars target={scroller} zoom={prefs.zoom} page={entry} />
    {/if}
    {#if finding}
      <div class="find" bind:this={findBar}>
        <SearchEntry chars={18.75} placeholder="Search in page…" bind:value={wanted} oninput={() => (find = { text: wanted, at: 0 })} onkeydown={findKey} />
        <button class="adw-button flat image" aria-label="Previous" title="Previous" onclick={() => seek(-1)}><span class="sym" style:--icon={`url(${sym('go-up-symbolic')})`}></span></button>
        <button class="adw-button flat image" aria-label="Next" title="Next" onclick={() => seek(1)}><span class="sym" style:--icon={`url(${sym('go-down-symbolic')})`}></span></button>
        <button class="adw-button flat image" aria-label="Close Search" title="Close Search" onclick={closeFind}><span class="sym" style:--icon={`url(${sym('window-close-symbolic')})`}></span></button>
      </div>
    {/if}
  </div>
  {#if narrow}<div class="bottom">{@render back()}<span class="gap"></span>{@render bookmarks()}</div>{/if}
</div>

{#if menu && menuButton}
  <Popover anchor={menuButton} label="Menu" menu onclose={() => (menu = false)}>
    <PopoverMenu {sections} onclose={() => (menu = false)} />
  </Popover>
{/if}
{#if marking && marksButton}
  <Popover anchor={marksButton} label="Bookmarks" flush above={narrow} onclose={() => (marking = false)}>
    <div class="marks">
      <div class="list">
        {#each marks as mark (mark.id)}
          <div class="mark">
            <button class="name" title={mark.title} onclick={() => ((marking = false), follow(`xref:${mark.id}`))}>{mark.title}</button>
            <button class="adw-button flat image" aria-label="Remove {mark.title}" onclick={() => removeMark(mark.id)}><span class="sym" style:--icon={`url(${sym('edit-delete-symbolic')})`}></span></button>
          </div>
        {/each}
      </div>
      {#if prefs.marks.includes(step.id)}
        <button class="adw-button text" onclick={() => removeMark(step.id)}>Remove Bookmark</button>
      {:else}
        <button class="adw-button text" onclick={() => addMark(step.id)}>Add Bookmark</button>
      {/if}
    </div>
  </Popover>
{/if}
{#if spot && app && spotMenu(spot).length}
  <Popover anchor={app} point={spot} arrow={false} align="start" label="Menu" menu refocus={focusPage} onclose={() => (spot = null)}>
    <PopoverMenu sections={spotMenu(spot)} onclose={() => (spot = null)} />
  </Popover>
{/if}
{#if about}
  <AboutDialog
    name="Help"
    {appIcon}
    developer="The GNOME Project"
    version="49.0"
    website="https://apps.gnome.org/Yelp"
    issueUrl="https://gitlab.gnome.org/GNOME/yelp/issues"
    troubleshooting={false}
    credits={[{ title: 'Developers', people: ['Shaun McCance', 'Mikael Hallendal', 'Alexander Larsson', 'Brent Smith', 'Don Scorgie', 'David King'] }]}
    copyright=""
    license={{ name: 'GNU General Public License, version 2 or later', url: 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html' }}
    onclose={() => (about = false)}
  />
{/if}

<style>
  .app { display: flex; flex-direction: column; height: 100%; min-height: 0; outline: none; background: var(--win-bg); color: var(--win-fg); }
  /* AdwToolbarView with raised bars: one bar holds the header and the search, in the header colour. */
  .top {
    position: relative; z-index: 2; flex: none; background: var(--hb-bg); transition: background-color 200ms ease-out;
    box-shadow: 0 1px color-mix(in srgb, var(--hb-shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--hb-shade) 50%, transparent);
  }
  :global(.window.backdrop) .top, :global(.window.backdrop) .bottom { background: var(--win-bg); }
  .window-title { display: flex; flex-direction: column; align-items: center; min-width: 0; padding: 0 12px; }
  .window-title:has(.subtitle) { margin-top: -2px; }
  .title { max-width: 100%; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .subtitle { max-width: 100%; font-size: .8333em; opacity: .55; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .address { height: 34px; padding: 0 9px; border: 0; border-radius: 9px; font: inherit; color: inherit; background: color-mix(in srgb, currentColor 10%, transparent); outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }

  /* searchbar > revealer (250ms, sliding down) > box, an AdwClamp of 425px in it. */
  .searchbar { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 250ms var(--ease), visibility 0s 250ms; }
  .searchbar.open { grid-template-rows: 1fr; visibility: visible; transition: grid-template-rows 250ms var(--ease); }
  .searchbar:not(.open) .room { overflow: hidden; }
  .room { min-height: 0; }
  .clamp { position: relative; display: grid; width: min(425px, 100% - 12px); margin-left: max(6px, round(down, 50% - 212.5px, 1px)); padding-bottom: 6px; }
  .completions {
    position: absolute; top: 34px; inset-inline: 9px; max-height: 402px; overflow: auto; padding: 6px; border-radius: 15px;
    color: var(--adw-popover-fg); background: var(--adw-popover-bg); background-clip: padding-box; border: 1px solid rgb(0 0 0 / 14%);
    box-shadow: 0 1px 5px 1px rgb(0 0 0 / 9%), 0 2px 14px 3px rgb(0 0 0 / 5%); scrollbar-width: none;
  }
  .hit { display: grid; grid-template-columns: 16px 1fr 16px; column-gap: 6px; row-gap: 3px; align-items: center; width: 100%; padding: 9px 12px; border-radius: 9px; text-align: start; }
  .hit:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .hit[aria-selected='true'] { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .none { visibility: hidden; }
  .name, .about { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .about { position: relative; top: 1px; grid-column: 2; line-height: 17px; font-size: .82em; text-rendering: geometricPrecision; opacity: .55; }

  .view { position: relative; flex: 1; min-height: 0; background: var(--view-bg); }
  .find { position: absolute; top: 0; right: 6px; z-index: 1; display: flex; gap: 6px; padding: 6px; border-radius: 0 0 12px 12px; background: var(--hb-bg); color: var(--win-fg); }
  .bottom { flex: none; display: flex; gap: 6px; padding: 6px; background: var(--hb-bg); box-shadow: 0 -1px color-mix(in srgb, var(--hb-shade) 50%, transparent); }
  .gap { flex: 1; }

  .zoom { display: grid; grid-template-columns: repeat(3, 1fr); justify-items: center; margin: 3px 0; }
  .numeric { font-variant-numeric: tabular-nums; }
  .marks { display: flex; flex-direction: column; gap: 12px; width: 280px; }
  .list { height: 200px; overflow: auto; scrollbar-width: none; }
  .mark { display: flex; align-items: center; gap: 4px; margin: 6px; border-radius: 9px; }
  .mark:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
  .mark .name { flex: 1; align-self: stretch; padding: 0 9px; text-align: start; }
  .marks > .adw-button { margin: 6px; }
</style>
