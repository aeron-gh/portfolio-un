<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // Settings (gnome-control-center 50.3): cc-window.blp, cc-panel-list.blp and cc-panel-list.c.
  import { onDestroy, onMount, tick, untrack, type Component, type Snippet } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fade, slide } from 'svelte/transition';
  import { icon } from '../icons';
  import { forget } from '../../system/polkit.svelte';
  import { safeStorage } from '../../system/settings';
  import { useWindow } from '../../wm/window-context';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu, { type MenuSection } from '../adw/PopoverMenu.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { appById, type AppProps } from '../registry';
  import appIcon from './icons/org.gnome.Settings.png?url';
  import { pageIcon } from './page-icon';
  import Panel, { providePanes } from './Panel.svelte';
  import { FOUND, GROUPS, helpPage, matches, PAGES, sorted, type Page } from './pages';

  type Inner = { id: string };
  /** The pages, each in a file of its own. A page may have to open one of its inner pages at once. */
  const VIEWS: Record<string, (inner?: string) => Promise<{ default: Component<{ open?: Inner }> }>> = {
    wifi: () => import('./WiFi.svelte'),
    network: () => import('./Network.svelte'),
    'online-accounts': () => import('./OnlineAccounts.svelte'),
    sharing: () => import('./Sharing.svelte'),
    wellbeing: () => import('./Wellbeing.svelte'),
    bluetooth: () => import('./Bluetooth.svelte'),
    display: () => import('./Displays.svelte'),
    sound: () => import('./Sound.svelte'),
    power: () => import('./Power.svelte'),
    multitasking: () => import('./Multitasking.svelte'),
    background: () => import('./Appearance.svelte'),
    ubuntu: () => import('./UbuntuDesktop.svelte'),
    applications: () => import('./Applications.svelte'),
    notifications: () => import('./Notifications.svelte'),
    search: () => import('./Search.svelte'),
    mouse: () => import('./Mouse.svelte'),
    keyboard: () => import('./Keyboard.svelte'),
    color: () => import('./Color.svelte'),
    printers: () => import('./Printers.svelte'),
    'universal-access': () => import('./Accessibility.svelte'),
    privacy: (inner) => ready(import('./Privacy.svelte'), inner),
    system: (inner) => ready(import('./System.svelte'), inner),
  };
  /** The inner page's code first, then both show at once. */
  async function ready<V extends { load: (id: string) => Promise<unknown> }>(page: Promise<V>, inner?: string): Promise<V> {
    const view = await page;
    if (inner) await view.load(inner);
    return view;
  }
  /** Inner pages that only other apps ask for: they have no name in the search. */
  const TAGGED = [{ id: 'usage', parent: 'privacy' }, { id: 'locations', parent: 'search' }];

  let { args }: AppProps = $props();
  const w = useWindow();
  const isPage = (id: unknown): id is string => FOUND.some((p) => p.id === id && !p.parent);
  /** The page asked for from outside. One inside another page opens both. */
  const asked = () => [...FOUND, ...TAGGED].find((p) => p.id === (args as { page?: string } | undefined)?.page);
  const ms = (n: number) => (prefersReducedMotion.current ? 0 : n);

  // ---- the page shown, and the ones before it (cc-window.c) ----------------
  const KEY = 'ubuntu.control-center.v1'; // org.gnome.Settings last-panel
  const store = safeStorage();
  const wanted = untrack(asked);
  const first = wanted ? (wanted.parent ?? wanted.id) : store?.getItem(KEY);
  let page = $state(isPage(first) ? first : PAGES[0].id);
  const current = $derived(FOUND.find((p) => p.id === page)!);
  let picked = $state(untrack(() => page)); // the arrow keys move the highlight, Enter opens the page
  let inner = $state.raw<Inner | undefined>(wanted?.parent ? { id: wanted.id } : undefined);
  let past: string[] = [];
  let inPage = $state(true); // AdwNavigationSplitView:show-content, which counts only when collapsed

  function show({ id: own, parent }: Pick<Page, 'id' | 'parent'>, goingBack = false) {
    const id = parent ?? own;
    [picked, inPage] = [id, true];
    inner = parent ? { id: own } : undefined;
    if (id === page) return;
    [about, shortcuts] = [null, null];
    if (!goingBack) past.push(page);
    page = id;
    try {
      store?.setItem(KEY, id);
    } catch {
      /* storage full: the next visit opens the first page */
    }
  }
  function previous() {
    const id = past.pop();
    if (!id) return;
    show({ id }, true);
    void toRow(false);
  }

  // ---- the list -------------------------------------------------------------
  let root = $state<HTMLElement>();
  let scroller = $state<HTMLElement>();
  let scrolled = $state(false);
  const rowOf = (id: string) => scroller?.querySelector<HTMLElement>(`.main [data-id="${id}"]`);
  /** cc_panel_list_scroll_to_center_row, and the keyboard goes to the row. */
  async function toRow(centre = true) {
    const id = picked; // a window that comes to the front gives the focus to its last row first
    await tick();
    const row = rowOf(id);
    if (!row || !scroller) return;
    if (centre) scroller.scrollTop = row.offsetTop + row.offsetHeight / 2 - scroller.clientHeight / 2;
    row.focus({ preventScroll: true });
  }
  /** gnome-control-center -s: the list opens as a search. */
  const wantedSearch = () => (args as { search?: string } | undefined)?.search;
  onMount(() => {
    const text = wantedSearch();
    void (text ? openSearch(text) : toRow());
  });
  onDestroy(forget);
  // Opened again from elsewhere: the window is the same, the page asked for is new.
  let started = false;
  $effect(() => {
    const to = asked();
    const text = wantedSearch();
    if (started && text) untrack(() => ((query = ''), void openSearch(text)));
    else if (started && to) untrack(() => (to.id === page ? (inPage = true) : (closeSearch(), show(to), void toRow())));
    started = true;
  });

  // ---- search ---------------------------------------------------------------
  let searching = $state(false);
  let query = $state('');
  let order = $state.raw(sorted(FOUND, ''));
  let hit = $state('');
  const results = $derived(order.filter((p) => matches(p, query)));
  const inResults = $derived(searching && query !== '');
  const entry = () => root?.querySelector<HTMLInputElement>('.searchbar input');

  function onquery() {
    order = sorted(order, query);
    hit = '';
  }
  async function openSearch(text = '') {
    searching = true;
    query += text;
    onquery();
    await tick();
    entry()?.focus();
  }
  function closeSearch() {
    [searching, query] = [false, ''];
    onquery();
  }
  /** search_row_activated_cb: the row in the main list is selected, centred and activated. */
  function choose(p: Page) {
    closeSearch();
    show(p);
    void toRow();
  }
  function onsearchkey(e: KeyboardEvent) {
    if (e.key === 'Enter' && inResults && results[0]) choose(results[0]);
    else if (e.key === 'Escape') (closeSearch(), void toRow(false));
    else if (e.key === 'ArrowDown') scroller?.querySelector<HTMLElement>('.rows:last-child .row')?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  // ---- menu and windows of its own -------------------------------------------
  let menuButton = $state<HTMLElement>();
  let menu = $state(false);
  let about = $state<Promise<typeof import('../adw/AboutDialog.svelte')> | null>(null);
  let shortcuts = $state<Promise<typeof import('../adw/ShortcutsDialog.svelte')> | null>(null);
  const showHelp = () => void appById('help').open?.(helpPage(page));
  const showShortcuts = () => (shortcuts = import('../adw/ShortcutsDialog.svelte'));
  const sections: MenuSection[] = [
    [
      { label: 'Keyboard Shortcuts', accel: 'Ctrl+?', onactivate: showShortcuts },
      { label: 'Help', accel: 'F1', onactivate: showHelp },
      { label: 'About Settings', onactivate: () => (about = import('../adw/AboutDialog.svelte')) },
    ],
  ];

  // ---- keys -------------------------------------------------------------------
  /** move-focus, read off the real app: up and down walk through a pane, left and right a line and then the panes. */
  function move(from: HTMLElement, key: string) {
    const stops = (pane: Element) => [...pane.querySelectorAll<HTMLElement>('.scroller :is(button:not(:disabled), [role="slider"])')].filter((b) => b.tabIndex >= 0 && !b.closest('[inert]'));
    const [list, content] = root!.querySelectorAll('.pane');
    const inList = list.contains(from);
    const own = stops(inList ? list : content);
    const at = own.indexOf(from);
    const next = own[at + (key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1)];
    const picked = list.querySelector<HTMLElement>('.rows:last-child .row.selected');
    const beside = next?.getBoundingClientRect().top === from.getBoundingClientRect().top;
    let to: HTMLElement | null | undefined;
    if (key === 'ArrowDown') to = inList && at < 0 ? picked : next;
    else if (key === 'ArrowUp') to = next ?? (inList ? (inResults && at === 0 ? entry() : null) : picked);
    else if (key === 'ArrowRight') to = inList ? stops(content)[0] : beside ? next : null;
    else to = inList ? null : beside ? next : picked;
    to?.focus();
  }
  function keys(e: KeyboardEvent) {
    if (e.defaultPrevented) return;
    const [k, ctrl] = [e.key, e.ctrlKey || e.metaKey];
    const target = e.target as HTMLElement;
    const act = (fn: () => unknown) => (e.preventDefault(), fn());
    if (ctrl && k.toLowerCase() === 'f') return act(() => openSearch());
    if (ctrl && ['q', 'w'].includes(k.toLowerCase())) return act(() => close(w.win.id));
    if (ctrl && k === '?') return act(showShortcuts);
    if (k === 'F1') return act(showHelp);
    if (k === 'F10') return act(() => (menu = !menu));
    if (e.altKey && k === 'ArrowLeft') return act(previous);
    if (ctrl || e.altKey) return;
    if (k.startsWith('Arrow') && target.matches('button')) return act(() => move(target, k));
    // gtk_search_bar_set_key_capture_widget: typing anywhere starts a search.
    if (k.length === 1 && k !== ' ' && !target.closest('input')) act(() => openSearch(k));
  }

  let width = $state(untrack(() => w.win.rect.w));
  const collapsed = $derived(width <= 550);
  let listTitle = $state(0);
  let dialogs = $state.raw<Snippet>();
  providePanes({ get collapsed() { return collapsed; }, toList: () => (inPage = false), get dialogs() { return dialogs; }, set dialogs(d: Snippet | undefined) { dialogs = d; } });
</script>

{#snippet row(p: Page, found = false)}
  <button
    class="row"
    class:selected={!collapsed && (found ? hit : picked) === p.id}
    data-id={p.id}
    data-takes-focus
    aria-current={!found && page === p.id ? 'page' : undefined}
    onfocus={() => (found ? (hit = p.id) : (picked = p.id))}
    onclick={() => (found ? choose(p) : show(p))}
  >
    <span class="sym" style:--icon={`url(${pageIcon(p)})`}></span>
    <span class="name">{p.name}</span>
    {#if found}<span class="description">{p.description}</span>{/if}
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="app" class:collapsed class:in-page={inPage} bind:this={root} bind:clientWidth={width} tabindex="-1" onkeydown={keys} onmousedown={keepFocus}>
  <div class="pane list" class:searching inert={collapsed && inPage}>
    <HeaderBar flat controls={collapsed} natural={listTitle + 24}>
      {#snippet start()}
        <button class="adw-button flat image" aria-label="Search" title="Search" aria-pressed={searching} onclick={() => (searching ? closeSearch() : openSearch())}>
          <span class="sym" style:--icon={`url(${icon('edit-find-symbolic')})`}></span>
        </button>
      {/snippet}
      {#snippet title()}<span class="title"><span bind:offsetWidth={listTitle}>Settings</span></span>{/snippet}
      {#snippet end()}
        <button bind:this={menuButton} class="adw-button flat image" aria-label="Main Menu" title="Main Menu" aria-haspopup="menu" aria-expanded={menu} onclick={() => (menu = !menu)}>
          <span class="sym" style:--icon={`url(${icon('open-menu-symbolic')})`}></span>
        </button>
      {/snippet}
    </HeaderBar>
    {#if searching}
      <div class="searchbar" transition:slide={{ duration: ms(250), easing: cubicOut }}>
        <SearchEntry chars={10} placeholder="Search settings" bind:value={query} oninput={onquery} onkeydown={onsearchkey} />
      </div>
    {/if}
    <div class="body">
      <div class="scroller" bind:this={scroller} onscroll={() => (scrolled = scroller!.scrollTop > 0)}>
        {#if inResults}
          <div class="rows" transition:fade={{ duration: ms(200), easing: cubicOut }}>
            {#each results as p (p.id)}{@render row(p, true)}{:else}
              <StatusPage compact icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
            {/each}
          </div>
        {:else}
          <div class="rows main" role="group" aria-label="Settings categories" transition:fade={{ duration: ms(200), easing: cubicOut }}>
            {#each GROUPS as group, g (g)}
              {#if g}<div class="separator" role="separator"></div>{/if}
              {#each group as p (p.id)}{@render row(p)}{/each}
            {/each}
          </div>
        {/if}
      </div>
      {#if scrolled}<div class="undershoot"></div>{/if}
      <Scrollbar target={scroller} />
    </div>
  </div>

  <div class="pane content" inert={collapsed && !inPage}>
    {#key page}
      <div class="page" data-page={page}>
        <!-- Until a page's code is here, and for the pages not built yet, its title alone. -->
        {#await untrack(() => VIEWS[page](inner?.id))}<Panel title={current.name} />{:then view}<view.default open={inner} />{/await}
      </div>
    {/key}
  </div>
  {@render dialogs?.()}
</div>

{#if menu && menuButton}
  <Popover anchor={menuButton} label="Main Menu" menu onclose={() => (menu = false)}>
    <PopoverMenu {sections} onclose={() => (menu = false)} />
  </Popover>
{/if}
{#await shortcuts then mod}
  {#if mod}
    <mod.default
      sections={[
        { title: 'General', items: [['Quit', 'Ctrl+Q'], ['Search', 'Ctrl+F'], ['Show help', 'F1'], ['Keyboard shortcuts', 'Ctrl+?']] },
        { title: 'Panels', items: [['Go back to previous panel', 'Alt+←']] },
        { title: 'Search', items: [['Cancel search', 'Escape']] },
      ]}
      onclose={() => (shortcuts = null)}
    />
  {/if}
{/await}
{#await about then mod}
  {#if mod}
    <mod.default
      name="Settings"
      {appIcon}
      developer="The GNOME Project"
      version="50.3"
      website="https://apps.gnome.org/Settings/"
      supportUrl="https://discourse.gnome.org/tag/settings"
      issueUrl="https://gitlab.gnome.org/GNOME/gnome-control-center/issues/"
      troubleshooting={false}
      copyright="© 1998 The GNOME Project"
      license={{ name: 'GNU General Public License, version 2 or later', url: 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html' }}
      onclose={() => (about = null)}
    />
  {/if}
{/await}

<style>
  /* AdwNavigationSplitView: the list is 25% of the window, between 180 and 280px. */
  .app {
    position: relative; display: grid; grid-template-columns: clamp(180px, 25%, 280px) minmax(0, 1fr); height: 100%; min-height: 0; overflow: hidden;
    outline: none; background: var(--win-bg); color: var(--win-fg);
  }
  .pane { position: relative; isolation: isolate; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  /* .sidebar-pane */
  .list { background: var(--adw-sidebar-bg); color: var(--adw-sidebar-fg); box-shadow: inset -1px 0 var(--adw-sidebar-border); transition: background-color 200ms ease-out; }
  :global(.window.backdrop) .list { background: var(--adw-sidebar-backdrop); }
  .title { display: block; padding: 0 12px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Collapsed: the page slides over the list, on AdwNavigationView's spring (stiffness 1000, critically damped). */
  .collapsed { grid-template-columns: minmax(0, 1fr); }
  .collapsed .pane { grid-area: 1 / 1; background: var(--win-bg); color: var(--win-fg); box-shadow: none; }
  .collapsed .content { transform: translateX(100%); visibility: hidden; transition: transform 300ms linear(0, .246, .565, .777, .892, .95, .977, .99, .996, .998, 1), visibility 300ms; }
  .collapsed.in-page .content { transform: none; visibility: visible; }

  /* .collapse-spacing: with two top bars, 3px above and below each. */
  .searching > :global(.headerbar.flat) { min-height: 40px; padding-block: 3px; margin-top: 3px; }
  .searchbar { flex: none; display: grid; padding: 3px 6px; margin-bottom: 3px; }

  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { position: relative; flex: 1; min-width: 0; display: grid; overflow: hidden auto; scrollbar-width: none; }
  .undershoot {
    position: absolute; left: 0; right: 0; top: 0; z-index: 1; height: 4px; pointer-events: none; box-shadow: inset 0 1px color-mix(in srgb, var(--adw-shade) 75%, transparent);
    background: linear-gradient(to bottom, color-mix(in srgb, var(--adw-shade) 75%, transparent), transparent 4px);
  }

  /* .navigation-sidebar: rows 2px apart, each with the grid's margins of 12px and 6px (cc-panel-list.c). */
  .rows { grid-area: 1 / 1; display: flex; flex-direction: column; gap: 2px; padding: 6px; }
  .row {
    flex: none; display: grid; grid-template-columns: 16px minmax(0, 1fr); column-gap: 12px; align-items: center; padding: 12px 14px; border-radius: 9px; text-align: left; outline: none;
  }
  .row:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .row:active { background: color-mix(in srgb, currentColor 16%, transparent); }
  .row.selected { background: color-mix(in srgb, currentColor 10%, transparent); }
  .row.selected:hover { background: color-mix(in srgb, currentColor 13%, transparent); }
  .row.selected:active { background: color-mix(in srgb, currentColor 19%, transparent); }
  :global(:root[data-focus-ring]) .row:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .name { line-height: 18px; }
  .description { grid-column: 2; line-height: 17.6px; padding: 0 .5px .8px 0; opacity: .55; } /* Pango breaks a line half a pixel earlier */
  .separator { flex: none; height: 1px; margin: 6px 0 4px; background: color-mix(in srgb, currentColor 15%, transparent); }

  .content { container-type: inline-size; overflow: hidden; }
  .page { position: relative; flex: 1; display: flex; flex-direction: column; min-height: 0; }
  /* The accent buttons in one row need this much. As in the real app, a narrower window cuts the page off. */
  .page[data-page='background'] { min-width: 436px; }
  @container (max-width: 420px) { .page[data-page='background'] { min-width: 382px; } }
</style>
