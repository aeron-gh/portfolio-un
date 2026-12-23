<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts" module>
  let aboutWin: string | null = null; // utilityOverlay.js: only one About window at a time
  /** The blue dot on the account button stays until it is first opened (FXA_ACCOUNTS_BADGE_REVISED). */
  const account = $state({ seen: false });
</script>

<script lang="ts">
  // Firefox 162 as the Ubuntu snap ships it
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { icon } from '../../icons';
  import { keepFocus } from '../adw/keep-focus';
  import { currentStyle } from '../../system/settings.svelte';
  import { useWindow } from '../../wm/window-context';
  import { close, fitToContent, focus, launch, minimize, toggleMaximize, wm } from '../../wm/wm.svelte';
  import type { AppProps } from '../registry';
  import type { Edit } from './folders.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';
  import { historyMenu, linkMenu, newTabMenu, pageMenu, tabMenu, toolbarMenu } from './menus';
  import NewTab from './NewTab.svelte';
  import type FindBar from './FindBar.svelte';
  import type { PanelProps } from './Panel.svelte';
  import UrlBar from './UrlBar.svelte';
  import { tint } from './group-colors';
  import { groupRowMenu } from './groups';
  import { addTab, attach, browsers, closeTab, go, inSight, lastUsed, prefs, reopenTab, step, stop, tabsOf, type Group, type Handoff, type Tab } from './session.svelte';
  import { display, labelFor } from './url';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const ic = (name: string) => `url(${icons[`./icons/${name}.svg`]})`;
  const gtk = (name: string) => `url(${icon(name)})`;

  let { winId, args }: AppProps = $props();
  const w = useWindow();
  // svelte-ignore state_referenced_locally
  const from = args as { url?: string; tabs?: Tab[]; active?: number } | undefined;
  const b = attach(winId, from?.url, from?.tabs, from?.active);
  const tab = $derived(b.tabs.find((t) => t.id === b.active) ?? b.tabs[0]);
  const dark = $derived(currentStyle() === 'dark');
  const maximized = $derived(w.win.state === 'maximized');
  let urlbar = $state<UrlBar>();
  let menu = $state<{ x: number; y: number; items: MenuItem[] } | null>(null);
  let panel = $state<{ name: PanelName; anchor: HTMLElement } | null>(null);
  // Three files of their own, on their way before the first click
  const panels = import('./panels');
  const places = import('./places');
  // the lists read the bookmarks that places adds
  const lists = Promise.all([import('./search'), places]).then(([l]) => l);
  const all = Promise.all([panels, places, lists]).then(([a, b, c]) => ({ ...a.default, ...b.default, ...c.default }));
  type PanelName = keyof Awaited<typeof all>;
  // A toolbar button opens its panel on the press, or on a click from the keyboard.
  const opens = (name: PanelName) => (e: MouseEvent) => {
    if (e.type === 'click' ? e.detail : e.button) return;
    panel = panel?.name === name ? null : { name, anchor: e.currentTarget as HTMLElement };
    if (name === 'account') account.seen = true;
  };
  // The page's icon can be dragged, so its panel opens on the click. A press on it closes an open one.
  let shut = false;
  function site(e: MouseEvent): void {
    if (e.button) return;
    if (e.type === 'click') return void (shut || (panel = { name: 'site', anchor: e.currentTarget as HTMLElement }));
    shut = panel?.name === 'site';
    if (shut) panel = null;
  }
  let strip = $state<HTMLElement>();
  // A frame loads its site again when it is moved in the document, so the pages stay in this order.
  const settled = $derived(b.tabs.toSorted((x, y) => x.id - y.id));
  let sidebar = $state(false);
  // Each tab gets a find bar at its first search, and keeps it.
  let Find = $state<typeof FindBar>();
  const findBar = import('./FindBar.svelte'); // on its way early, or the first letters typed would be lost
  let finding = $state<number[]>([]);
  const pages: Record<number, HTMLElement> = $state({});
  const bars: Record<number, FindBar> = $state({});
  async function find(step?: -1 | 1): Promise<void> {
    const { id } = tab;
    Find ??= (await findBar).default;
    if (!finding.includes(id)) finding.push(id);
    await tick();
    void (step ? bars[id]?.again(step) : bars[id]?.open());
  }
  let handoff = $state<Handoff>('');
  let root = $state<HTMLElement>();

  // The page title and the brand, or the brand alone (browser.ftl, browser-window-title)
  $effect(() => {
    w.win.title = tab?.title ? `${tab.title} — Mozilla Firefox` : 'Mozilla Firefox';
  });

  onMount(() => {
    const like = lastUsed(winId); // each new window is as big as the last one used
    if (like) {
      const full = like.state === 'maximized';
      const { w: wide, h: high } = (full && like.restore) || like.rect;
      fitToContent(winId, high, wide);
      return void (full && toggleMaximize(winId));
    }
    // browser-init.js: 90% of the screen, at most 1280 × 1040, maximised when both are less.
    const width = Math.min(innerWidth * 0.9, 1280); // on Wayland GTK calls the whole monitor free, top bar and dock too
    const height = Math.min(innerHeight * 0.9, 1040);
    if (width < 1280 && height < 1040) toggleMaximize(winId);
    else fitToContent(winId, height, width);
  });
  onDestroy(() => delete browsers[winId]);

  const closeIt = (t: Tab) => closeTab(b, t, () => close(winId));
  const quit = () => Object.keys(browsers).forEach((id) => close(id));
  function navigate(url: string, newTab = false): void {
    if (newTab && tab.kind !== 'newtab') addTab(b, url);
    else void go(tab, url, true);
    root?.focus({ preventScroll: true }); // browser-init.js: a page that loads takes the keyboard from the address bar
  }

  // browser-init.js: New Tab puts the keyboard in the address bar. Each tab remembers whether it was there.
  let last: Tab | undefined;
  $effect(() => {
    const t = tab;
    const blank = t.kind === 'newtab';
    untrack(() => {
      const switched = last !== t;
      if (switched && last) last.bar = urlbar?.hasKeys();
      last = t;
      if (wm.focused !== winId) return; // a window at the back leaves the keyboard where it is
      if (blank ? !switched || t.bar !== false : switched && t.bar) void urlbar?.focusField();
      else if (switched && urlbar?.hasKeys()) root?.focus({ preventScroll: true });
    });
  });
  // A window that comes to the front has its keys in Firefox, not in the frame around it.
  $effect(() => {
    if (wm.focused !== winId) return;
    void tick().then(() => {
      if (!root || document.activeElement !== root.closest('.window')) return;
      if (tab.kind === 'newtab' && tab.bar !== false) void urlbar?.focusField();
      else root.focus({ preventScroll: true });
    });
  });
  const reload = (t: Tab) => void go(t, t.url);
  // browser.zoom levels (toolkit.zoomManager.zoomValues).
  const ZOOMS = [0.3, 0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.2, 1.33, 1.5, 1.7, 2, 2.4, 3, 4, 5];
  function zoomBy(step: -1 | 0 | 1): void {
    const at = ZOOMS.findIndex((z) => z >= tab.zoom - 0.001);
    tab.zoom = step === 0 ? 1 : ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + step))];
  }

  function cycle(step: number): void {
    const tabs = inSight(b);
    b.active = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length].id;
  }

  async function openAbout(): Promise<void> {
    const { default: view } = await import('./AboutFirefox.svelte');
    if (aboutWin && wm.wins.some((x) => x.id === aboutWin)) return focus(aboutWin);
    aboutWin = await launch('firefox', undefined, { view, size: { w: 730, h: 408, minW: 730, minH: 408 }, title: 'About Mozilla Firefox' });
  }

  // browser.xhtml #mainKeyset. The visitor's own browser keeps a few (Ctrl+T, Ctrl+W, Ctrl+N) for itself.
  function onkeydown(e: KeyboardEvent): void {
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey && !e.altKey;
    const t = tab;
    const action =
      ctrl && !e.shiftKey && k === 't' ? () => addTab(b)
      : ctrl && !e.shiftKey && (k === 'w' || e.key === 'F4') ? () => (t.pinned ? (b.active = (inSight(b).find((o) => !o.pinned) ?? t).id) : closeIt(t))
      : ctrl && e.shiftKey && k === 't' ? () => reopenTab(b)
      : ctrl && !e.shiftKey && k === 'n' ? () => void launch('firefox')
      : ctrl && e.shiftKey && k === 'w' ? () => close(winId)
      : ctrl && !e.shiftKey && k === 'q' ? quit
      : ctrl && (e.key === 'Tab' || e.key === 'PageDown' || e.key === 'PageUp') ? () => cycle(e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1)
      : e.altKey && !e.ctrlKey && /^[1-9]$/.test(e.key) ? () => (b.active = (inSight(b)[+e.key - 1 - (e.key === '9' ? 9 : 0)] ?? inSight(b).at(-1))!.id)
      : (e.altKey && e.key === 'ArrowLeft') || (ctrl && e.key === '[') ? () => step(t, -1)
      : (e.altKey && e.key === 'ArrowRight') || (ctrl && e.key === ']') ? () => step(t, 1)
      : e.key === 'F5' || (ctrl && k === 'r') ? () => reload(t)
      : e.key === 'Escape' && t.loading ? () => stop(t)
      : (ctrl && k === 'l') || (e.altKey && k === 'd') ? () => urlbar?.focusField(true)
      : ctrl && !e.shiftKey && k === 'd' ? star
      : ctrl && (k === 'k' || k === 'j') ? () => urlbar?.pick()
      : e.key === 'F6' ? () => urlbar?.focusField()
      : ctrl && (e.key === '=' || e.key === '+') ? () => zoomBy(1)
      : ctrl && (e.key === '-' || e.key === '_') ? () => zoomBy(-1)
      : ctrl && e.key === '0' ? () => zoomBy(0)
      : e.ctrlKey && e.altKey && k === 'z' ? () => (sidebar = !sidebar)
      : ctrl && !e.shiftKey && k === 'f' ? () => find()
      : (ctrl && k === 'g') || e.key === 'F3' ? () => find(e.shiftKey ? -1 : 1)
      : ctrl && e.shiftKey && k === 'a' ? async () => void urlbar?.search((await lists).LOCAL[1])
      : ctrl && e.shiftKey && k === 'b' ? () => (prefs.bookmarks = bookmarks ? 'never' : 'always')
      : null;
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  }

  function onmousedown(e: MouseEvent): void {
    const el = e.target as Element;
    if (!el.closest('.page') || el.closest('a, img')) keepFocus(e); // a page's text can be selected, but no link dragged out
    if (document.activeElement instanceof HTMLIFrameElement) root?.focus({ preventScroll: true }); // a page in a frame would keep every key
  }

  function openMenu(e: MouseEvent, items: MenuItem[]): void {
    menu = items.length ? { x: e.clientX, y: e.clientY, items } : null;
  }

  $effect(() => {
    if (tab.group) tab.group.seen = Date.now(); // the lists of groups start with the one looked at last
  });
  const label = (g: Group) => root!.querySelector<HTMLElement>(`[data-group="${g.id}"]`)!;
  /** The panel under a group's name. New: a group that Cancel takes apart again. */
  const groupPanel = (g: Group, name: 'group' | 'newgroup') => void tick().then(() => (panel = { name, anchor: label(g) }));
  function fold(g: Group): void {
    g.folded = !g.folded;
    panel = null;
  }

  // What was right-clicked says which menu it has, in data-menu.
  function oncontextmenu(e: MouseEvent): void {
    e.preventDefault();
    const el = (e.target as Element).closest<HTMLElement>('[data-menu]');
    const link = (e.target as Element).closest<HTMLAnchorElement>('.panel a[href]');
    const kind = el?.dataset.menu;
    if (kind === 'group') return groupPanel(b.tabs.find((t) => t.group?.id === +el!.dataset.group!)!.group!, 'group');
    openMenu(e,
      link ? linkMenu(b, link.href, link.innerText.split('\n').at(-1)!)
      : kind === 'tab' ? tabMenu(winId, b, b.tabs.find((t) => t.id === +el!.dataset.tab!)!, (g) => groupPanel(g, 'newgroup'))
      : kind === 'grouprow' ? groupRowMenu(b, +el!.dataset.group!)
      : kind === 'newtab' ? newTabMenu(b)
      : kind === 'history' ? historyMenu(tab)
      : kind === 'launcher' ? [{ label: 'Hide Sidebar', run: () => (sidebar = false) }, { label: 'Customize Sidebar' }, { label: 'Turn on Vertical Tabs' }]
      : kind === 'page' ? pageMenu(tab, star)
      : kind ? toolbarMenu(b, kind as Parameters<typeof toolbarMenu>[1]) : [],
    );
  }

  // LinkTargetDisplay: a link's address shows once the pointer rests on it, and steps aside for it.
  let link = $state({ url: '', shown: false, aside: false });
  let linkBox = $state<HTMLElement>();
  let over = '';
  let linkTimer: ReturnType<typeof setTimeout>;
  function onlink(e: PointerEvent): void {
    const url = (e.target as Element).closest<HTMLAnchorElement>('a[href]')?.href ?? '';
    if (link.shown) {
      const r = linkBox!.parentElement!.getBoundingClientRect();
      link.aside = e.clientX - r.left < linkBox!.offsetWidth && r.bottom - e.clientY < linkBox!.offsetHeight;
    }
    if (url === over && (link.shown || !url)) return;
    clearTimeout(linkTimer);
    over = url;
    if (!url) linkTimer = setTimeout(() => (link.shown = false), 250);
    else if (link.shown) link.url = url;
    else linkTimer = setTimeout(() => (link = { url, shown: true, aside: false }), 80); // browser.overlink-delay
  }
  onDestroy(() => clearTimeout(linkTimer));

  async function star(): Promise<void> {
    if (panel?.name === 'star') return void (panel = null);
    urlbar?.revert();
    await tick();
    const anchor = root?.querySelector<HTMLElement>('.star');
    if (anchor) panel = { name: 'star', anchor }; // New Tab hides the star and the page's icon, so nothing opens there (panelAnchorNodeForAction)
  }
  const act: PanelProps['act'] = {
    open: (url, newTab) => (newTab ? void addTab(b, url) : navigate(url)),
    closeTab: closeIt, newWindow: () => void launch('firefox'), quit, about: openAbout, reload: () => reload(tab), zoom: zoomBy, find: () => void find(),
    star, showToolbar: () => (toolbarFor = page), nameGroup: (g) => groupPanel(g, 'newgroup'),
    saved: (group) => void tick().then(() => root && (panel ??= { name: group ? 'savedgroup' : 'saved', anchor: root.querySelector('.last')! })),
    search: (m, behind) => void (behind ? addTab(b, urlbar!.results(m), b.tabs.length, false) : urlbar?.search(m)),
  };
  const page = $derived(`${tab.id} ${tab.nav}`);
  const openAll = (urls: string[]) => urls.forEach((u, i) => addTab(b, u, b.tabs.length, !i)); // loadTabs: the first one shows
  let toolbarFor = $state(''); // the page whose bookmark goes on the toolbar: it shows there as well
  let editing = $state<Edit | null>(null);
  const bookmarks = $derived(prefs.bookmarks === 'always' || (prefs.bookmarks === 'newtab' && (tab.kind === 'newtab' || toolbarFor === page)));
  const onStrip = (e: Event) => !(e.target as Element).closest('.tab, button');
</script>

{#snippet tabBox(t: Tab)}
  {@const selected = t.id === b.active}
  {@const g = t.group}
  <div
    class="tab" class:selected class:pinned={t.pinned} class:line={g} class:folded={g?.folded && !selected} style={g && tint(g.color)} aria-hidden={g?.folded && !selected} role="tab" tabindex={selected ? 0 : -1} aria-selected={selected}
    onmousedown={(e) => e.button === 0 && (b.active = t.id)}
    onauxclick={(e) => e.button === 1 && closeIt(t)}
    data-menu="tab" data-tab={t.id}
  >
    <span class="tab-bg"></span>
    <span class="tab-content">
      {#if t.loading}<span class="throbber" style:--i={ic('loading')}></span>
      {:else if t.icon === icons['./icons/info.svg']}<span class="favicon info" style:--i={ic('info')}></span>
      {:else if t.icon}<img class="favicon" src={t.icon} alt="" onerror={() => (t.icon = '')} />
      {:else if t.pinned}<span class="favicon info" style:--i={ic('defaultFavicon')}></span>{/if}
      <span class="label">{t.title || labelFor(t.url)}</span>
      <button class="close" title="Close tab" aria-label="Close tab" style:--i={ic('close-12')} onmousedown={(e) => e.stopPropagation()} onclick={() => closeIt(t)}></button>
    </span>
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ff" class:dark tabindex="-1" bind:this={root} {onkeydown} {onmousedown} {oncontextmenu} onpointerdown={(e) => void places.then((p) => p.lift(e, b, (g) => groupPanel(g, 'newgroup')))}>
  <div class="toolbox" class:sidebar>
    <div class="strip" data-menu="strip" onpointerdown={(e) => onStrip(e) && w.startMove(e)} ondblclick={(e) => onStrip(e) && toggleMaximize(winId)}>
      <div class="spacer" data-menu="empty"></div>
      <div class="tabs" role="tablist" bind:this={strip}>
        {#if b.tabs[0].pinned}<div class="pins">{#each b.tabs.filter((t) => t.pinned) as t (t.id)}{@render tabBox(t)}{/each}</div>{/if}
        <div class="others">
          {#each b.tabs.filter((t) => !t.pinned) as t (t.id)}
            {@const g = t.group}
            {@const mates = g ? tabsOf(b, g) : []}
            {@const here = !g?.folded || mates.some((m) => m.id === b.active)}
            {#if g && t === mates[0]}
              <div class="group" class:line={here} style={tint(g.color)} data-menu="group" data-group={g.id}>
                <button class="name" title={g.folded ? undefined : `${g.name || 'Unnamed Group'} — Expanded`} aria-label={g.name || 'Unnamed Group'} aria-expanded={!g.folded} onclick={() => fold(g)}>{g.name || '\u200b'}</button>
              </div>
            {/if}
            {@render tabBox(t)}
            {#if g?.folded && here && mates.length > 1 && t === mates.at(-1)}
              {@const more = `${mates.length - 1} more tab${mates.length > 2 ? 's' : ''}`}
              <div class="group count line" style={tint(g.color)}><button title={more} aria-label={more} onclick={() => fold(g)}>+{mates.length - 1}</button></div>
            {/if}
          {/each}
          <button class="tb" data-menu="newtab" title="Open a new tab (Ctrl+T)" aria-label="New Tab" onclick={() => addTab(b)}><span class="box" style:--i={ic('plus')}></span></button>
        </div>
      </div>
      <button class="tb" class:open={panel?.name === 'tabs'} onmousedown={opens('tabs')} onclick={opens('tabs')} data-menu="button" title="Search and manage tabs" aria-label="Search and manage tabs"><span class="box" style:--i={ic('search-tabs')}></span></button>
      <div class="wbuttons" data-menu="fixed">
        <button class="wb" title="Minimize" aria-label="Minimize" onclick={() => minimize(winId)}><span style:--i={gtk('window-minimize-symbolic')}></span></button>
        <button class="wb" title={maximized ? 'Restore Down' : 'Maximize'} aria-label={maximized ? 'Restore Down' : 'Maximize'} onclick={() => toggleMaximize(winId)}>
          <span style:--i={gtk(maximized ? 'window-restore-symbolic' : 'window-maximize-symbolic')}></span>
        </button>
        <button class="wb" title="Close" aria-label="Close" onclick={() => close(winId)}><span style:--i={gtk('window-close-symbolic')}></span></button>
      </div>
    </div>

    <div class="navbar" data-menu="empty">
      <button class="tb first" data-menu="sidebar" title="{sidebar ? 'Hide' : 'Show'} sidebar (Alt+Ctrl+Z)" aria-label="Sidebar" onclick={() => (sidebar = !sidebar)}><span class="box" style:--i={ic('sidebar-collapsed')}></span></button>
      <button class="tb" data-menu="history" title={'Go back one page (Alt+Left Arrow)\nRight-click or pull down to show history'} aria-label="Back" aria-disabled={!tab.back.length} onclick={() => step(tab, -1)}>
        <span class="box" style:--i={ic('back')}></span>
      </button>
      <button class="tb" data-menu="history" title={'Go forward one page (Alt+Right Arrow)\nRight-click or pull down to show history'} aria-label="Forward" aria-disabled={!tab.forward.length} onclick={() => step(tab, 1)}>
        <span class="box" style:--i={ic('forward')}></span>
      </button>
      {#if tab.loading}
        <button class="tb" data-menu="button" title="Stop loading this page (Esc)" aria-label="Stop" onclick={() => stop(tab)}><span class="box" style:--i={ic('close')}></span></button>
      {:else}
        <button class="tb" data-menu="button" title="Reload current page (Ctrl+R)" aria-label="Reload" onclick={() => reload(tab)}><span class="box" style:--i={ic('reload')}></span></button>
      {/if}
      <div class="spring"></div>
      <UrlBar bind:this={urlbar} bind:handoff {tab} shield={{ open: panel?.name === 'site', press: site }} picker={{ open: panel?.name === 'engines', press: opens('engines') }} star={{ open: panel?.name === 'star', press: star }} {lists} onnavigate={navigate} onmenu={openMenu} />
      <div class="spring"></div>
      <button class="tb" class:open={panel?.name === 'account'} onmousedown={opens('account')} onclick={opens('account')} data-menu="button" title="Account" aria-label="Account">
        <span class="box" style:--i={ic('avatar-empty')}></span>
        {#if !account.seen}<span class="dot" style:background-image={ic('badge-blue')}></span>{/if}
      </button>
      <button class="tb" class:open={panel?.name === 'extensions'} onmousedown={opens('extensions')} onclick={opens('extensions')} data-menu="extensions" title="Extensions" aria-label="Extensions"><span class="box" style:--i={ic('extension')}></span></button>
      <button class="tb last" class:open={/^(menu|saved)/.test(panel?.name ?? '')} onmousedown={opens('menu')} onclick={opens('menu')} data-menu="fixed" title="Open application menu" aria-label="Open application menu">
        <span class="box" style:--i={ic('menu')}></span>
      </button>
    </div>

    {#if bookmarks}
      <div class="bookmarks" data-menu="bookmarks">
        {#await places then { Toolbar }}<Toolbar onopen={act.open} onall={openAll} onmenu={openMenu} onedit={(m) => (editing = m)} />{/await}
      </div>
    {/if}
  </div>

  <div class="body">
  {#if sidebar}{#await panels then { Sidebar }}<Sidebar />{/await}{/if}
  <div class="browser" class:sidebar onpointermove={onlink} onpointerleave={onlink}>
    {#each settled as t (t.id)}
      <div class="panel" class:shown={t.id === b.active} data-menu="page">
        <div class="page" bind:this={pages[t.id]}>
        {#if t.kind === 'newtab'}
          <NewTab {handoff} {panels} onopen={(url) => go(t, url, true)} onsearch={() => urlbar?.takeKeys()} />
        {:else if t.kind === 'site'}
          {#key t.shown}
            <iframe
              title={t.title}
              src={t.src}
              style:--z={t.zoom}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
              referrerpolicy="no-referrer"
              allow="fullscreen; clipboard-write"
              onload={() => (t.loading = false)}
            ></iframe>
          {/key}
        {:else if t.kind === 'file'}
          {#key t.shown}<iframe title={t.title} srcdoc={t.src} sandbox="allow-scripts" style:--z={t.zoom}></iframe>{/key}
        {:else if t.kind === 'blank'}
          <div class="blank"></div>
        {:else}
          {#await panels then { NetError }}{#key t.shown}<NetError kind={t.kind} url={t.url} onretry={() => reload(t)} />{/key}{/await}
        {/if}
        </div>
        {#if Find && finding.includes(t.id)}<Find tab={t} page={pages[t.id]} bind:this={bars[t.id]} />{/if}
      </div>
    {/each}
    <div class="link-box" class:shown={link.shown} class:aside={link.aside} bind:this={linkBox}><span>{display(link.url)}</span></div>
  </div>
  </div>

  {#if strip}{#await panels then { TabCard }}<TabCard {b} strip={strip!} {pages} blocked={!!(menu || panel)} />{/await}{/if}
  {#if panel}
    {@const { name, anchor } = panel}
    {#await all then all}
      {@const Panel = all[name]}
      <Panel {anchor} {b} {tab} {act} {name} onclose={() => (panel = null)} />
    {/await}
  {/if}
  {#if editing}{#await places then { MarkWindow }}<MarkWindow edit={editing!} onclose={() => (editing = null)} />{/await}{/if}
  {#if menu}<Menu {...menu} onclose={() => (menu = null)} />{/if}
</div>

<style>
  /* Yaru's GTK colours, as Firefox's native theme reads them (browser.theme.native-theme, on by default) */
  .ff :global(:is(button, input)) { text-rendering: inherit; } /* the browser's own form styles reset it */
  .ff {
    outline: none;
    text-rendering: geometricPrecision; /* Chromium on Linux rounds glyph widths, and Firefox does not */
    --toolbox-bg: #ebebeb; --toolbox-bg-inactive: #fafafa; --toolbox-text: #3d3d3d;
    --toolbar-bg: #fbfbfb; --toolbar-text: #3d3d3d;
    --field-bg: rgb(0 0 0 / .05); --field-focus-bg: #fff; --field-focus-text: #000;
    --accent: #e95420; --link: #c34113; --menu: #fafafa; --menu-text: #3d3d3d; --menu-hover: #ddd;
    --badge-border: #9e9ea0; --check-border: #817f84; --check-bg: #fff; --link-box: #fafafa; --link-box-border: #c7c7c7;
    --separator: color-mix(in srgb, var(--toolbar-text) 10%, transparent); --urlbar-min: 275px;
    /* the tick in a 16px check box (nsNativeBasicTheme PaintCheckMark) */
    --tick: polygon(2.65px 8.25px, 5.95px 12.1px, 7.05px 12.1px, 13.1px 4.95px, 12.82px 3.3px, 11.45px 3.3px, 7.05px 8.8px, 5.95px 9.07px, 3.75px 6.6px);
    position: relative; display: flex; flex-direction: column; height: 100%; overflow: hidden; container-type: inline-size;
    background: var(--toolbox-bg); color: var(--toolbox-text); font: 14.6667px var(--font); color-scheme: light;
    transition: background-color .2s ease;
  }
  .ff.dark {
    --toolbox-bg: #222; --toolbox-bg-inactive: #2c2c2c; --toolbox-text: #f7f7f7;
    --toolbar-bg: #4c4c4c; --toolbar-text: #f7f7f7;
    --field-bg: oklch(0 0 0 / 30%); --field-focus-bg: #272727; --field-focus-text: #fff;
    --link: #f29b7d; --menu: #272727; --menu-text: #f7f7f7; --menu-hover: #454545;
    --badge-border: #7c7c7e; --check-border: #949297; --check-bg: #272727; --link-box: #2c2c2c; --link-box-border: #181818;
    --separator: color-mix(in srgb, var(--toolbar-text) 6%, transparent);
    color-scheme: dark;
  }
  :global(.window.backdrop) .ff { background: var(--toolbox-bg-inactive); }
  :global(.window.backdrop) .strip { opacity: .6; } /* browser-shared.css: the title bar fades when the window is inactive */
  @container (width <= 770px) { .navbar { --urlbar-min: 205px; } }
  @container (width <= 550px) { .navbar { --urlbar-min: 140px; } }

  button { font: inherit; color: inherit; }
  .toolbox {
    flex: none; border-bottom: 1px solid var(--separator);
    background: linear-gradient(var(--toolbar-bg) 0 0) bottom / 100% 1px no-repeat border-box; /* under the see-through line */
  }

  /* #TabsToolbar: 44px, a 40px spacer, then the tabs (tabs.css, tab.tokens.css). */
  .strip { position: relative; display: flex; height: 44px; transition: opacity .2s ease; }
  .spacer { flex: none; width: 40px; }
  .tabs, .others { display: flex; flex: 1; min-width: 0; }
  .pins { display: flex; } /* ponytail: they never scroll, where Firefox's do once they fill the strip */
  .others { overflow-x: auto; scrollbar-width: none; } /* the spring after the + is this space */
  .tab { position: relative; flex: 0 1 225px; min-width: 76px; max-width: 225px; padding: 0 2px; container-type: inline-size; transition: min-width .1s ease-out, max-width .1s ease-out; }
  .pinned { flex: none; width: 36px; min-width: 0; }
  .folded { min-width: 0; max-width: 0; padding: 0; overflow: clip; }
  @media (prefers-reduced-motion: reduce) { .tab { transition: none; } }
  /* .tab-group-line: one line under the name, the tabs and the counter */
  .line::after { content: ''; position: absolute; inset: auto 0 1px; height: 2px; background: var(--g); }
  .line + .line::after { left: -1px; }
  /* A tab over a group: the line it would have there. A tab or a name it is held over lights up. */
  .tab:global([data-join])::after { display: none; }
  .tab:global([data-join='yes'])::after { content: ''; display: block; position: absolute; inset: auto 0 1px; height: 2px; border-radius: 1px; background: var(--g); }
  :global([data-aim]) .tab-bg, :global([data-aim]) .name { background: var(--g-invert) !important; outline: 2px solid var(--g); outline-offset: -1px; }
  :global([data-aim]) .name { color: var(--g-invert-text); }
  .line:not(:has(+ .line:not([data-group])))::after { border-radius: 0 1px 1px 0; }
  .group { position: relative; flex: none; display: flex; align-items: center; margin-left: 3px; padding-right: 3px; }
  [data-group].line::after { border-radius: 1px 0 0 1px; }
  .name {
    min-width: 32px; max-width: 10em; height: 32px; padding: 0 8px; border: 0; border-radius: 16px 16px 16px 4px; overflow: hidden;
    background: var(--g); color: var(--g-text); font-weight: 600; line-height: 32px; text-align: center; text-overflow: ellipsis; white-space: nowrap;
  }
  .name:hover { background: var(--g-hover); }
  .count { margin: 0 3px 0 0; padding-left: 3.6667px; }
  .count button { min-width: 24px; height: 24px; padding: 3.6667px; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--g) 10%, transparent); color: var(--g); line-height: 16px; white-space: nowrap; }
  .tab-bg { position: absolute; inset: 6px 2px; border-radius: 24px; transition: background-color .1s; }
  .tab:hover:not(.selected) .tab-bg { background: color-mix(in srgb, currentColor 17%, transparent); }
  .selected .tab-bg { background: var(--toolbar-bg); box-shadow: 0 0 1px rgb(0 0 0 / .15), 0 1px 2px rgb(0 0 0 / .2); }
  .selected { color: var(--toolbar-text); }
  .tab-content { position: relative; display: flex; align-items: center; height: 100%; padding: 0 8px; }
  .favicon, .throbber { flex: none; width: 16px; height: 16px; margin-right: 5.5px; }
  .pinned :is(.favicon, .throbber) { margin: 0; }
  .pinned .label { flex: none; width: 0; }
  .throbber { background: currentColor; opacity: .7; mask: var(--i) 0 0 / 480px 16px no-repeat; animation: throb 1.05s steps(30) infinite; }
  .info { background: currentColor; mask: var(--i) center / 16px no-repeat; }
  @keyframes throb { to { mask-position: -480px 0; } }
  .label {
    position: relative; top: .47px; flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; line-height: 1.7;
    mask-image: linear-gradient(to left, transparent, #000 2em);
  }
  .close {
    flex: none; width: 20px; height: 20px; margin-right: -4px; padding: 4px; border: 0; border-radius: 21px;
    background: none; position: relative;
  }
  .close::after { content: ''; position: absolute; inset: 4px; background: currentColor; mask: var(--i) center / 12px no-repeat; }
  .close:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .close:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  @container (width <= 140px) { .tab:not(.selected) .close, .pinned .close { display: none; } }

  /* .titlebar-button: libadwaita's 24px round buttons, 6.5px apart, 10px more after the last (browser.css). */
  .wbuttons { display: flex; }
  .wb { display: flex; align-items: center; padding: 0 6.5px; border: 0; background: none; }
  .wb:last-child { padding-right: 10px; }
  .wb span { position: relative; width: 24px; height: 24px; border-radius: 50%; background: color-mix(in srgb, currentColor 10%, transparent); transition: background-color .2s ease; }
  .wb span::after { content: ''; position: absolute; inset: 0; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .wb:hover span { background: color-mix(in srgb, currentColor 15%, transparent); }
  .wb:hover:active span { background: color-mix(in srgb, currentColor 30%, transparent); }

  /* .toolbarbutton-1: a 32px round icon box in 2px of padding. */
  .tb { position: relative; flex: none; display: flex; align-items: center; padding: 0 2px; border: 0; background: none; }
  .tb.first { padding-left: 4px; }
  .tb.last { padding-right: 4px; }
  .tb .box { position: relative; width: 32px; height: 32px; border-radius: 24px; }
  .tb .box::after { content: ''; position: absolute; inset: 8px; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .tb:hover:not([aria-disabled='true']) .box { background: color-mix(in srgb, currentColor 17%, transparent); }
  .tb:hover:active:not([aria-disabled='true']) .box, .tb.open .box { background: color-mix(in srgb, currentColor 30%, transparent); }
  .tb[aria-disabled='true'] { opacity: .4; }
  .dot { position: absolute; top: 1px; right: 4px; width: 14px; height: 14px; background: 0 0 / 16px no-repeat; }

  .navbar { position: relative; display: flex; align-items: center; height: 40px; background: var(--toolbar-bg); color: var(--toolbar-text); }
  .spring { flex: 80 80 0; min-width: 1px; max-width: 112px; }

  /* #PersonalToolbar with nothing in it (browser.ftl personal-toolbar-empty-description). */
  .bookmarks { margin-bottom: .35px; } /* 30px in all: a page starts on a whole pixel */
  .bookmarks { display: flex; align-items: center; height: 29.6667px; padding: 0 7.3333px; background: var(--toolbar-bg); color: var(--toolbar-text); }

  .toolbox.sidebar { border-bottom: 0; }
  .body { flex: 1; display: flex; min-height: 0; background: var(--toolbar-bg); }
  .browser { position: relative; flex: 1; min-width: 0; }
  .browser.sidebar { border: solid var(--separator); border-width: 1px 0 0 1px; border-radius: 12px 0 0; overflow: hidden; animation: aside .2s cubic-bezier(.2, 0, 0, 1); }
  @keyframes aside { from { transform: translateX(-41px); } }
  @media (prefers-reduced-motion: reduce) { .browser.sidebar { animation: none; } }
  .panel { position: absolute; inset: 0; display: flex; flex-direction: column; visibility: hidden; overflow: hidden; }
  .page { position: relative; flex: 1; min-height: 0; overflow: hidden; user-select: text; }
  .page :global(::selection) { background: #e95420; color: #fff; }
  .panel.shown { visibility: visible; }
  iframe {
    width: calc(100% / var(--z)); height: calc(100% / var(--z)); border: 0; display: block; background: #fff;
    transform: scale(var(--z)); transform-origin: 0 0; color-scheme: normal;
  }
  /* #statuspanel: 2em more above the label, for the pointer to push it aside sooner (content-area.css) */
  .link-box {
    position: absolute; bottom: 0; left: 0; max-width: calc(100% - 5px); padding-top: 2em; box-sizing: border-box; pointer-events: none;
    display: flex; opacity: 0; visibility: hidden; transition: opacity .12s ease-out, visibility .12s;
  }
  .link-box.shown { opacity: 1; visibility: visible; }
  .link-box.aside { left: auto; right: 0; max-width: 50%; }
  .link-box span {
    margin-right: 1em; padding: 2px 4px 2.4px 6px; border: 1px solid var(--link-box-border); border-width: 1px 1px 0 0; border-radius: 0 .3em 0 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 18px; background: var(--link-box); color: var(--menu-text);
  }
  .link-box.aside span { margin: 0 0 0 1em; padding: 2px 6px 2.4px 4px; border-width: 1px 0 0 1px; border-radius: .3em 0 0; }
  .blank { position: absolute; inset: 0; background: light-dark(#fff, #1c1b22); }
</style>
