<svelte:options css="injected" />

<script lang="ts" module>
  /** Cards put away once stay away: appmenu-fxa-sign-in-promo, then browser.promo.syncPromo.* */
  const dismissed = $state({ main: false, history: false, bookmarks: false });
</script>

<script lang="ts">
  // The ☰ panel and its lists (browser.xhtml #appMenu-mainView, #PanelUI-history)
  import plus from './icons/add-circle-fill.svg?url';
  import close from './icons/close.svg?url';
  import { LOCAL } from './engines';
  import { groupRow, groupRows } from './groups';
  import globe from './icons/defaultFavicon.svg?url';
  import fullscreen from './icons/fullscreen.svg?url';
  import kit from './icons/kit-signed-out.svg?url';
  import openNew from './icons/open-in-new.svg?url';
  import minus from './icons/subtract-circle-fill.svg?url';
  import bookmarksKit from './icons/sync-bookmarks.svg?url';
  import historyKit from './icons/sync-history.svg?url';
  import groupsKit from './icons/tab-groups-kit.svg?url';
  import Panel, { rows, type Item, type PanelProps, type Row } from './Panel.svelte';
  import { addTab, history, marks, newGroup, prefs, reopenTab, shelf, type Closed, type Shelved, type Visit } from './session.svelte';
  import { bestTitle } from './url';

  let { anchor, b, tab, act, onclose }: PanelProps = $props();
  let path = $state(['main']);
  const to = (view: string) => () => (path = [...path, view]);
  const web = $derived(/^https?:/.test(tab.url)); // the Report items apply to a site
  const toolbar = $derived(prefs.bookmarks === 'always' || (prefs.bookmarks === 'newtab' && tab.kind === 'newtab'));

  /** A page's row: it opens here, or in a new tab with Ctrl or the middle button. */
  const site = (v: Visit): Row => ({
    label: v.title || bestTitle(v.url), img: v.icon, icon: globe, run: (e) => act.open(v.url, e.ctrlKey || e.button === 1),
  });

  const main: Item[] = [
    { label: 'New Tab', keys: 'Ctrl+T', run: () => act.open('about:newtab', true) },
    { label: 'New Window', keys: 'Ctrl+N', run: act.newWindow },
    { label: 'New Private Window', keys: 'Ctrl+Shift+P' },
    'sep',
    { label: 'History', nav: true, run: to('history') },
    { label: 'Bookmarks', nav: true, run: to('bookmarks') },
    { label: 'Tab groups', nav: true, run: to('groups') },
    { label: 'Downloads', keys: 'Ctrl+Shift+Y' },
    { label: 'Passwords' },
    { label: 'Extensions and Themes', keys: 'Ctrl+Shift+F' },
    'sep',
    { label: 'Print…', keys: 'Ctrl+P' },
    { label: 'Save Page As…', keys: 'Ctrl+S' },
    { label: 'Translate Page…', disabled: true },
    { label: 'Find in Page…', keys: 'Ctrl+F', run: act.find },
  ];
  const more: Item[] = [
    { label: 'Settings' },
    { label: 'More Tools', nav: true, run: to('tools') },
    { label: 'Help and Report', nav: true, run: to('help') },
  ];
  const past = $derived<Item[]>([
    { label: 'Recently Closed Tabs', nav: true, disabled: !gone.length, run: to('closed') },
    { label: 'Recently Closed Windows', nav: true, disabled: true }, // ponytail: closed windows are not kept
    { label: 'Search History', run: () => act.search(LOCAL[2], false) },
    'sep',
    { label: 'Clear Recent History…' },
    'sep',
    { head: 'Recent history' },
    ...history.slice(0, 42).map(site), // CustomizableWidgets: maxResults=42
  ]);
  /** What was closed, the newest first. A saved group is in the lists of groups instead. */
  const gone = $derived(b.closed.filter((v) => !v.shut || !shelf.includes(v.shut)).reverse());
  /** room: a lone empty tab goes away. The two buttons at the bottom leave it (onRestoreAllTabsCommand). */
  const undo = (v: Closed, room: boolean) => reopenTab(b, b.closed.indexOf(v), room);
  let opened = $state<Shelved>(); // the closed group whose tabs are listed
  const hint = (first: boolean) => (first ? { keys: 'Ctrl+Shift+T' } : {});
  const closed = $derived<Item[]>(gone.map((v, i): Row => (v.shut
    ? { ...groupRow(v.shut, false, 'Unnamed group'), nav: true, run: () => ((opened = v.shut), to('shut')()) }
    : { ...site(v), ...hint(!i), run: () => undo(v, true) })));
  /** One tab of a closed group comes back alone. */
  function pick(i: number): void {
    const [v] = opened!.pages.splice(i, 1);
    if (!opened!.pages.length) b.closed = b.closed.filter((c) => c.shut !== opened);
    addTab(b, v.url);
  }
  const groups = $derived(groupRows(b));
  /** New Group: a new tab in a new group behind the others, and the panel that names it. */
  function create(): void {
    onclose();
    act.nameGroup(newGroup(b, addTab(b, 'about:newtab', b.tabs.length, false, undefined), false));
  }
  const markRows = $derived<Item[]>([
    { label: marks.some((m) => m.url === tab.url) ? 'Edit this bookmark…' : 'Bookmark current tab…', keys: 'Ctrl+D', run: act.star },
    { label: 'Search bookmarks', run: () => act.search(LOCAL[0], false) },
    { label: `${toolbar ? 'Hide' : 'Show'} bookmarks toolbar`, run: () => (prefs.bookmarks = toolbar ? 'never' : 'always') },
    'sep',
    { head: 'Recent bookmarks' },
    ...marks.slice(0, 42).map(site),
  ]);
  const tools: Item[] = [
    { label: 'Customize Toolbar…' },
    { label: 'Translate…' },
    { label: 'Edit PDF…' },
    'sep',
    { head: 'Browser tools' },
    { label: 'Web Developer Tools', keys: 'Ctrl+Shift+I' },
    { label: 'Task Manager', keys: 'Shift+Esc' },
    { label: 'Remote Debugging' },
    { label: 'Browser Console', keys: 'Ctrl+Shift+J' },
    { label: 'Responsive Design Mode', keys: 'Ctrl+Shift+M' },
    { label: 'Eyedropper' },
    { label: 'Page Source', keys: 'Ctrl+U' },
    { label: 'Extensions for Developers' },
  ];
  // #PanelUI-helpItems, with the switch-device promo between Share Ideas and About
  const help = $derived<Item[]>([
    { label: 'Get Help', key: 'h', run: () => act.open('https://support.mozilla.org/1/firefox/162.0/Linux/en-US/firefox-help', true) },
    { label: 'Report Broken Site', nav: true, disabled: !web },
    { label: 'Report Deceptive Site…', key: 'd', disabled: !web },
    'sep',
    { label: 'Troubleshoot Mode…', key: 'M' },
    { label: 'More Troubleshooting Information', key: 't' },
    'sep',
    { label: 'Share Ideas and Feedback…', key: 'S', run: () => act.open('https://connect.mozilla.org/', true) },
  ]);
</script>

<Panel
  {anchor} {onclose} bind:path width={25} lock
  views={{
    main: { body: mainView },
    history: { title: 'History', body: historyView, foot: historyFoot },
    closed: { title: 'Recently Closed Tabs', body: closedView, foot: closedFoot },
    shut: { title: opened ? opened.name || 'Unnamed group' : ' ', body: shutView, foot: shutFoot },
    bookmarks: { title: 'Bookmarks', body: bookmarksView, foot: bookmarksFoot },
    groups: { title: 'Tab groups', body: groupsView },
    tools: { title: 'More Tools', body: toolsView },
    help: { title: 'Help and Report', body: helpView },
  }}
/>

{#snippet mainView()}
  {#if dismissed.main}
    <div class="item"><span class="label">Sync and Save Data</span><button class="signin" onclick={onclose}>Sign In</button></div>
  {:else}
    <div class="card promo">
      <img src={kit} alt="" />
      <div class="promo-text">
        <span class="heading">Sync your data everywhere</span>
        <button class="link" onclick={onclose}>Sign in</button>
      </div>
      <button class="dismiss" title="Dismiss" aria-label="Dismiss" onclick={() => (dismissed.main = true)}><span class="i" style:--i="url({close})"></span></button>
    </div>
  {/if}
  <div class="sep zap" role="separator"></div>
  {@render rows(main, onclose)}
  <div class="item zoom">
    <span class="label">Zoom</span>
    <button class="ctl" title="Zoom out (Ctrl+-)" onclick={() => act.zoom(-1)}><span class="i" style:--i="url({minus})"></span></button>
    <button class="ctl pct" title="Reset zoom level (Ctrl+0)" onclick={() => act.zoom(0)}>{Math.round(tab.zoom * 100)}%</button>
    <button class="ctl" title="Zoom in (Ctrl++)" onclick={() => act.zoom(1)}><span class="i" style:--i="url({plus})"></span></button>
    <button class="ctl full" title="Display the window in full screen (F11)"><span class="i" style:--i="url({fullscreen})"></span></button>
  </div>
  <div class="sep" role="separator"></div>
  {@render rows(more, onclose)}
  <div class="sep" role="separator"></div>
  <button class="item" onclick={onclose}><span class="label">Share Firefox</span><span class="i share" style:--i="url({openNew})"></span></button>
  {@render rows(['sep', { label: 'Quit', keys: 'Ctrl+Q', run: act.quit }], onclose)}
{/snippet}

{#snippet historyView()}{@render rows(past, onclose)}{/snippet}
{#snippet historyFoot()}
  {@render rows(['sep', { label: 'Manage History', keys: 'Ctrl+Shift+H' }], onclose)}
  {@render sync('history', historyKit)}
{/snippet}
{#snippet closedView()}{@render rows(closed, onclose)}{/snippet}
{#snippet closedFoot()}{@render rows(['sep', { label: 'Reopen all tabs', run: () => gone.forEach((v) => undo(v, false)) }], onclose)}{/snippet}
{#snippet shutView()}{@render rows((opened?.pages ?? []).map((v, i) => ({ ...site(v), ...hint(!i && gone[0]?.shut === opened), run: () => pick(i) })), onclose)}{/snippet}
{#snippet shutFoot()}{@render rows(['sep', { label: 'Reopen tab group', run: () => undo(gone.find((v) => v.shut === opened)!, false) }], onclose)}{/snippet}
{#snippet bookmarksView()}{@render rows(markRows, onclose)}{/snippet}
{#snippet bookmarksFoot()}
  {@render rows(['sep', { label: 'Manage bookmarks', keys: 'Ctrl+Shift+O' }], onclose)}
  {@render sync('bookmarks', bookmarksKit)}
{/snippet}
{#snippet toolsView()}{@render rows(tools, onclose)}{/snippet}

<!-- sync-promo.mjs -->
{#snippet sync(kind: 'history' | 'bookmarks', image: string)}
  {#if !dismissed[kind]}
    <div class="card sync">
      <img src={image} alt="" />
      <div class="sync-text">
        <span class="sync-heading">Stay in sync across devices</span>
        <button class="link" onclick={onclose}>Sign in</button>
      </div>
      <button class="dismiss" title="Dismiss" aria-label="Dismiss" onclick={() => (dismissed[kind] = true)}><span class="i" style:--i="url({close})"></span></button>
    </div>
  {/if}
{/snippet}

<!-- tab-groups-list.css: what shows while there are no groups -->
{#snippet groupsView()}
  {#if groups.length}
    <div class="group-rows">{@render rows([{ label: 'New Group', run: create }, 'sep', ...groups], onclose)}</div>
  {:else}
  <div class="groups">
    <img src={groupsKit} alt="" />
    <p class="groups-heading">Tidy up your tabs</p>
    <p class="groups-text">Drag one tab onto another or right-click a tab to start organizing. We’ll save your groups here so they’re easy to find later.</p>
    <button class="btn" onclick={create}>Create a tab group</button>
  </div>
  {/if}
{/snippet}

{#snippet helpView()}
  {@render rows(help, onclose)}
  <!-- moz-promo, shown because Nova is on (panelUI.js) -->
  <div class="device">
    <div class="card device-box">
      <span>Getting a new device soon? Take Firefox with you!</span>
      <button class="link" onclick={() => (onclose(), act.open('https://support.mozilla.org/kb/how-do-i-set-sync-up-on-my-computer', true))}>How to migrate your data</button>
    </div>
  </div>
  {@render rows(['sep', { label: 'About Firefox', key: 'A', run: act.about }], onclose)}
{/snippet}

<style>
  .group-rows :global([data-group]) { min-height: 38px; }
  .group-rows :global(.i) { width: 22px; height: 22px; }
  .promo { display: flex; gap: 7.3333px; align-items: center; margin: 0 11px 11px; padding: 10px; }
  .promo img { width: 32px; flex: none; }
  .promo-text { flex: 1; display: flex; flex-direction: column; gap: 1.8333px; align-items: flex-start; }
  .promo .dismiss { align-self: flex-start; }
  .signin { border: 0; border-radius: 16px; padding: 4px 12px; background: color-mix(in srgb, currentColor 13%, transparent); color: inherit; font: inherit; }
  /* #appMenu-fxa-separator.proton-zap: Nova's tab accent, violet-30 to orange-30 */
  .sep.zap::before { border-image: linear-gradient(96deg, #b89cff 20.68%, #ff9565 79.34%) 1; }
  .zoom { gap: 0; }
  .ctl { display: grid; place-items: center; width: 23.3333px; height: 24px; margin: -3px 0 -3px 1.8333px; padding: 0; border: 0; border-radius: 16px; background: none; color: inherit; font: inherit; }
  .pct { width: auto; min-width: calc(2.8em + 7.3333px); height: 25.3333px; margin-block: -3.6667px; }
  .full .i { width: 14px; height: 14px; }
  .share { opacity: .6; }

  .sync { position: relative; flex: none; display: flex; align-items: center; gap: 11px; margin: 8px 8px 0; padding: 14.6667px; }
  .sync img { width: 40px; flex: none; }
  .sync-text { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 7.3333px; padding-right: 39.3333px; }
  .sync-heading { margin: 1px 0 -1px; font-size: 16.6167px; font-weight: 600; line-height: 20px; }
  .sync .dismiss { position: absolute; top: 7.3333px; right: 8px; width: 32px; height: 32px; }

  .groups { display: flex; flex-direction: column; align-items: center; text-align: center; }
  .groups img { width: 229px; height: 161px; padding: 8px; box-sizing: border-box; }
  .groups p { margin: 0 8px; padding: 8px; }
  .groups-heading { font-size: 17.6px; line-height: 22px; }
  .groups-text { line-height: 18px; color: color-mix(in srgb, currentColor 69%, transparent); }
  .groups .btn { margin: 8px; }

  .device { margin: 0 8px 4px; padding: 8px; }
  .device-box { display: flex; flex-direction: column; align-items: flex-start; gap: 7.3333px; padding: 11px; }
</style>
