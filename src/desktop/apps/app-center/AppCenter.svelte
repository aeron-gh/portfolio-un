<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // App Center (snap-store 0+git.bbc2ed78): store_app.dart's pane and pages, in yaru 12.0.0's sizes.
  import { untrack } from 'svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import type { AppProps } from '../registry';
  import logo from './app-center.svg?url';
  import { CATEGORIES, type CatalogApp, type Category } from './catalog';
  import { BANNERS, CATEGORY_INFO, layoutFor, loadInstalled, saveInstalled, search, shortDate, updatedAgo } from './store';
  import { openUrl } from '../web';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const sym = (name: string) => `url(${icons[`./icons/${name}.svg`]})`;

  let { args }: AppProps = $props();
  const apps: CatalogApp[] = JSON.parse(document.getElementById('catalog')?.textContent || '[]'); // pages/desktop
  const byId = (id: string) => apps.find((a) => a.id === id);
  const inCategory = (cat: Category) => apps.filter((a) => a.categories.includes(cat));

  // ---- where we are: the pane picks the first page, the rest are pushed on top -----------------
  type Route = { page: 'explore' } | { page: 'category'; cat: Category } | { page: 'search'; q: string } | { page: 'manage' } | { page: 'about' } | { page: 'app'; id: string };
  let stack = $state<Route[]>([{ page: 'explore' }]);
  const route = $derived(stack[stack.length - 1]);
  const root = $derived(stack[0]);
  let scroller = $state<HTMLElement>();
  function go(to: Route, push = true) {
    stack = push ? [...stack, to] : [to];
    if (scroller) scroller.scrollTop = 0;
  }
  const back = () => stack.length > 1 && (stack = stack.slice(0, -1));
  const openApp = (id: string) => go({ page: 'app', id });

  type Nav = { label: string; icon: string; filled: string; to: Route };
  const catNav = (cat: Category): Nav => ({ label: CATEGORY_INFO[cat].name, icon: CATEGORY_INFO[cat].icon, filled: CATEGORY_INFO[cat].filled, to: { page: 'category', cat } });
  const NAV_TOP: Nav[] = [
    { label: 'Explore', icon: 'compass', filled: 'compass-filled', to: { page: 'explore' } },
    ...(['featured', 'productivity', 'development', 'games'] as const).map(catNav),
  ];
  const NAV_BOTTOM: Nav[] = [
    { label: 'Manage', icon: 'app-grid', filled: 'app-grid', to: { page: 'manage' } },
    { label: 'About', icon: 'question', filled: 'question-filled', to: { page: 'about' } },
  ];
  const selected = (n: Nav) => n.to.page === root.page && (n.to.page !== 'category' || (root.page === 'category' && n.to.cat === root.cat));

  // ---- the column: 556, 848 or 1272 wide, centred (layout.dart) --------------------------------
  let pageWidth = $state(1069);
  const L = $derived(layoutFor(pageWidth));

  // ---- search (search_field.dart): Enter shows the results; Ctrl+F comes back here ------------
  let query = $state('');
  let field = $state<HTMLInputElement>();
  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (query.trim()) go({ page: 'search', q: query.trim() });
  }

  // A snap:// address, and --search. The window that is open takes them too.
  $effect(() => {
    const asked = args as { app?: string; search?: string } | undefined;
    untrack(() => {
      if (asked?.app) openApp(asked.app);
      if (asked?.search) go({ page: 'search', q: (query = asked.search) });
    });
  });

  // ---- installs: snapd's change, as a progress that runs to 100% -------------------------------
  let installed = $state(loadInstalled(globalThis.localStorage ?? null));
  let busy = $state<Record<string, { kind: 'install' | 'remove'; pct: number }>>({});
  const timers = new Map<string, ReturnType<typeof setInterval>>();
  $effect(() => () => timers.forEach(clearInterval));
  function change(id: string, kind: 'install' | 'remove') {
    busy[id] = { kind, pct: 0 };
    timers.set(id, setInterval(() => {
      const step = busy[id];
      if (!step) return;
      step.pct = Math.min(100, step.pct + (kind === 'install' ? 4 : 10));
      if (step.pct < 100) return;
      stop(id);
      if (kind === 'install') installed[id] = Date.now();
      else delete installed[id];
      saveInstalled(globalThis.localStorage ?? null, $state.snapshot(installed));
    }, 80));
  }
  function stop(id: string) {
    clearInterval(timers.get(id));
    timers.delete(id);
    delete busy[id];
  }
  const launchApp = (a: CatalogApp) => a.links[0] && openUrl(a.links[0].href); // url_launcher: the default browser

  // ---- share: copy the app's link, then the floating snackbar -----------------------------------
  let snack = $state('');
  let snackTimer: ReturnType<typeof setTimeout> | undefined;
  async function copyLink(a: CatalogApp) {
    try {
      await navigator.clipboard.writeText(a.links[0]?.href ?? '');
    } catch {
      return;
    }
    snack = 'Link copied to clipboard';
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => (snack = ''), 4000);
  }

  // ---- Manage: nothing to update; Check for updates looks, then says so again ------------------
  let checking = $state(false);
  const installedApps = $derived(apps.filter((a) => installed[a.id] !== undefined));
  const daysSince = (at: number) => Math.floor((Date.now() - at) / 86_400_000);

  /** The card's last line: what a rating and its votes stand for here. */
  const metric = (a: CatalogApp) => (a.prs ? `${a.prs.total} merged pull requests` : (a.status ?? ''));

  function keys(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      field?.select();
    }
  }

  // Flutter handles shortcuts at the app's root, so the root holds the keyboard from the start.
  let rootEl = $state<HTMLElement>();
  $effect(() => rootEl?.focus({ preventScroll: true }));

  // GitHub avatars stand in for snap icons; one that fails to load becomes YaruPlaceholderIcon.
  let broken = $state<Record<string, boolean>>({});
</script>

{#snippet appIcon(a: CatalogApp, size: number)}
  {#if broken[a.publisher]}
    <span class="placeholder" style:width="{size}px" style:height="{size}px"></span>
  {:else}
    <img class="app-icon" src="https://github.com/{a.publisher}.png?size={size * 2}" alt="" width={size} height={size} loading="lazy" onerror={() => (broken[a.publisher] = true)} />
  {/if}
{/snippet}

{#snippet card(a: CatalogApp)}
  <button class="card" onclick={() => openApp(a.id)}>
    {@render appIcon(a, 56)}
    <span class="card-text">
      <span class="title-block"><span class="name">{a.name}</span><span class="publisher">{a.publisher}</span></span>
      <span class="summary">{a.summary}</span>
      <span class="metric">{metric(a)}</span>
    </span>
  </button>
{/snippet}

{#snippet grid(list: CatalogApp[])}
  <div class="grid" style:grid-template-columns="repeat({L.cols}, minmax(0, 1fr))">
    {#each list as a (a.id)}<div class="cell" style:aspect-ratio="{L.small ? 548 : 416} / 170">{@render card(a)}</div>{/each}
  </div>
{/snippet}

{#snippet section(cat: Category)}
  {@const banner = BANNERS[cat]!}
  {@const list = inCategory(cat)}
  {#if list.length}
    <div class="banner" style:background="linear-gradient(90deg, {banner.colors[0]}, {banner.colors[1]})">
      <div class="banner-text">
        <p class="slogan">{banner.slogan}</p>
        <button class="btn white" onclick={() => go({ page: 'category', cat }, false)}>{banner.button}</button>
      </div>
      {#if !L.small}
        <div class="banner-icons">
          {#each list.slice(0, 3) as a (a.id)}
            <button class="icon-tile" aria-label={a.name} title={a.name} onclick={() => openApp(a.id)}>{@render appIcon(a, 48)}</button>
          {/each}
        </div>
      {/if}
    </div>
    {#if list.length > 3}<div class="gap-24"></div>{@render grid(list.slice(3, 9))}{/if}
  {/if}
{/snippet}

{#snippet results(title: string, list: CatalogApp[], empty: [string, string])}
  <h1 class="headline results-title">{title}</h1>
  {#if list.length}
    {@render grid(list)}
    <div class="gap-24"></div>
  {:else}
    <div class="empty">
      <p class="headline">{empty[0]}</p>
      <p class="title-medium">{empty[1]}</p>
    </div>
  {/if}
{/snippet}

{#snippet details(a: CatalogApp)}
  {@const step = busy[a.id]}
  <div class="details">
    <div class="title-row">
      {@render appIcon(a, 96)}
      <div class="title-text">
        <h1 class="headline">{a.name}</h1>
        <span class="publisher">{a.publisher}</span>
        <span class="categories">
          {#each a.categories.filter((c) => c !== 'featured') as c, i (c)}{#if i}, {/if}<button class="link" onclick={() => go({ page: 'category', cat: c })}>{CATEGORY_INFO[c].name}</button>{/each}
        </span>
      </div>
      <button class="icon-btn" aria-label="Copy link" title="Copy link" onclick={() => copyLink(a)}><span class="sym" style:--icon={sym('share')}></span></button>
    </div>
    <div class="actions">
      {#if step}
        <span class="spinner" aria-hidden="true"></span>
        <span class="change"><span>{step.kind === 'install' ? 'Installing' : 'Uninstalling'}</span><span class="pct">{step.pct}%</span></span>
        <button class="btn outlined cancel" onclick={() => stop(a.id)}>Cancel</button>
      {:else if installed[a.id] !== undefined}
        <button class="btn green" onclick={() => launchApp(a)}>Open</button>
        <button class="btn outlined" onclick={() => change(a.id, 'remove')}>Uninstall</button>
      {:else}
        <button class="btn green" onclick={() => change(a.id, 'install')}>Install</button>
      {/if}
    </div>
    <hr />
    <dl class="info" style:grid-template-columns="repeat({L.info}, minmax(0, 1fr))">
      {#if a.prs}
        <div><dt>Merged pull requests</dt><dd>{a.prs.total}</dd></div>
        <div><dt>Language</dt><dd>{a.tech}</dd></div>
        {#if a.prs.last}<div><dt>Last updated</dt><dd>{shortDate(a.prs.last)}</dd></div>{/if}
      {:else if a.status}
        <div><dt>Status</dt><dd>{a.status}</dd></div>
        <div><dt>Built with</dt><dd>{a.tech}</dd></div>
      {/if}
      <div>
        <dt>Links</dt>
        <dd class="links">{#each a.links as l (l.href)}<button class="link" onclick={() => openUrl(l.href)}>{l.label}</button>{/each}</dd>
      </div>
    </dl>
    <hr />
    <p class="headline">{a.summary}</p>
    <div class="description">
      {#if a.description !== a.summary}<p>{a.description.replace(a.summary, '').trim()}</p>{/if}
      {#each a.prs?.repos ?? [] as { repo, prs } (repo)}
        <p>Merged pull requests in {repo} ({prs.length}):</p>
        <ul>{#each prs as pr (pr.number)}<li><button class="link" onclick={() => openUrl(`https://github.com/${repo}/pull/${pr.number}`)}>#{pr.number} {pr.title}</button></li>{/each}</ul>
      {/each}
    </div>
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ac" bind:this={rootEl} tabindex="-1" onkeydown={keys} onmousedown={keepFocus}>
  <nav class="pane" aria-label="App Center">
    <HeaderBar flat controls={false}>
      {#snippet title()}<span class="pane-title">App Center</span>{/snippet}
    </HeaderBar>
    <div class="nav-list">
      {#each NAV_TOP as n (n.label)}{@render navRow(n)}{/each}
      <div class="spacer"></div>
      {#each NAV_BOTTOM as n (n.label)}{@render navRow(n)}{/each}
    </div>
  </nav>
  <section class="page" bind:clientWidth={pageWidth}>
    <HeaderBar flat>
      {#snippet start()}
        {#if stack.length > 1}
          <button class="icon-btn" aria-label="Back" title="Back" onclick={back}><span class="sym" style:--icon={sym('go-previous')}></span></button>
        {/if}
      {/snippet}
      {#snippet title()}
        <form class="search" role="search" onsubmit={submit}>
          <span class="sym search-icon" style:--icon={sym('magnifying-glass')}></span>
          <input bind:this={field} bind:value={query} type="text" placeholder="Search for apps" aria-label="Search for apps" />
          <button type="button" class="clear" aria-label="Clear" disabled={!query} onclick={() => ((query = ''), field?.focus())}>
            <span class="sym" style:--icon={sym('edit-clear')}></span>
          </button>
        </form>
      {/snippet}
    </HeaderBar>
    <div class="scroll" bind:this={scroller}>
      <div class="column" style:width="{L.total}px">
        {#if route.page === 'explore'}
          <div class="gap-56"></div>
          {@render section('featured')}
          <h2 class="headline section-title">Categories</h2>
          <div class="categories-grid" style:grid-template-columns="repeat({L.info}, minmax(0, 1fr))">
            {#each CATEGORIES as c (c)}
              <button class="category" onclick={() => go({ page: 'category', cat: c })}>
                <span class="sym" style:--icon={sym(CATEGORY_INFO[c].filled)}></span>{CATEGORY_INFO[c].name}
              </button>
            {/each}
          </div>
          {#each ['development', 'productivity'] as const as c (c)}
            {#if inCategory(c).length}<div class="gap-56"></div>{@render section(c)}{/if}
          {/each}
          <div class="gap-24"></div>
        {:else if route.page === 'category'}
          {@render results(CATEGORY_INFO[route.cat].name, inCategory(route.cat), [
            'Sorry, we couldn’t find any packages in this category',
            'Try a different category or use more general keywords',
          ])}
        {:else if route.page === 'search'}
          {@render results(`Results for "${route.q}"`, search(apps, route.q), [`No results found for "${route.q}"`, 'Try using different or more general keywords'])}
        {:else if route.page === 'app'}
          {@const a = byId(route.id)}
          {#if a}{@render details(a)}{/if}
        {:else if route.page === 'manage'}
          <div class="gap-24"></div>
          <h1 class="headline">Manage</h1>
          <div class="gap-48"></div>
          <div class="manage-row">
            <h2 class="title-medium strong">Updates available (0)</h2>
            <div class="manage-buttons">
              <button class="btn outlined" disabled={checking} onclick={() => ((checking = true), setTimeout(() => (checking = false), 1500))}>
                <span class="sym" style:--icon={sym('sync')}></span>{checking ? 'Checking for updates' : 'Check for updates'}
              </button>
              <button class="btn green" disabled><span class="sym" style:--icon={sym('download')}></span>Update all</button>
            </div>
          </div>
          <div class="gap-24"></div>
          <p class="title-medium">No updates available. Your applications are all up to date.</p>
          <div class="gap-48"></div>
          <h2 class="title-medium strong">Installed apps</h2>
          <div class="gap-24"></div>
          {#if installedApps.length}
            <ul class="installed" aria-label="Installed apps">
              {#each installedApps as a (a.id)}
                <li>
                  {@render appIcon(a, 40)}
                  <span class="row-name">{a.name}</span>
                  <span class="row-when">{updatedAgo(daysSince(installed[a.id]))}</span>
                  <span class="row-fill"></span>
                  <button class="btn outlined" onclick={() => launchApp(a)}>Open</button>
                  <button class="btn outlined" onclick={() => change(a.id, 'remove')}>Uninstall</button>
                </li>
              {/each}
            </ul>
          {/if}
          <div class="gap-24"></div>
        {:else}
          <div class="about">
            <div class="gap-24"></div>
            <img src={logo} alt="" width="256" height="256" />
            <h1 class="headline about-name">App Center</h1>
            <div class="gap-56"></div>
            <p>Be part of the community:</p>
            <div class="community">
              <span>Contribute or report bug</span>
              <button class="link" onclick={() => openUrl('https://github.com/ubuntu/app-center')}>Find us on GitHub</button>
            </div>
            <p class="footer">©️ {new Date().getFullYear()} Canonical Ltd.</p>
          </div>
        {/if}
      </div>
    </div>
    <Scrollbar target={scroller} />
    {#if snack}<div class="snackbar" role="status">{snack}</div>{/if}
  </section>
</div>

{#snippet navRow(n: Nav)}
  <button class="nav-row" aria-current={selected(n) ? 'page' : undefined} onclick={() => go(n.to, false)}>
    <span class="sym" style:--icon={sym(selected(n) ? n.filled : n.icon)}></span>{n.label}
  </button>
{/snippet}

<style>
  /* yaru 12.0.0's light theme colours (common_themes.dart). */
  .ac {
    --fg: #363636; --dim: rgb(0 0 0 / 60%); --side: #f8f8f8; --line: #d1d1d1; --outline: #cccccc; --green: #0e8420;
    --orange: #e95420; --link: #0066cc;
    display: flex; height: 100%; min-height: 0; background: #fff; color: var(--fg); font-size: 14.66px; outline: none;
  }
  .ac :global(.headerbar) { background: none; }
  button { font: inherit; color: inherit; }
  .sym { width: 20px; height: 20px; flex: none; }

  /* The pane: 210px, the sidebar colour, rows 44px tall with 8px corners (yaru_master_tile.dart). */
  .pane { flex: none; width: 210px; display: flex; flex-direction: column; background: var(--side); border-right: 1px solid var(--line); }
  .pane-title { font-size: 14px; font-weight: 500; }
  .nav-list { flex: 1; display: flex; flex-direction: column; gap: 2px; padding: 8px 0; min-height: 0; overflow: auto; }
  .spacer { flex: 1; }
  .nav-row {
    display: flex; align-items: center; gap: 10px; height: 44px; margin: 0 8px; padding: 0 16px; border: 0; border-radius: 8px;
    background: none; text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .nav-row .sym { margin-right: 4px; opacity: .8; } /* the 24px icon column, then 10px */
  .nav-row:hover { background: color-mix(in srgb, var(--fg) 4%, transparent); }
  .nav-row[aria-current='page'] { background: color-mix(in srgb, var(--fg) 4%, transparent); }
  .nav-row[aria-current='page'] .sym { opacity: 1; }
  .nav-row:focus-visible, .card:focus-visible, .category:focus-visible { outline: 2px solid var(--orange); outline-offset: -2px; }

  .page { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .scroll { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; }
  .column { margin: 0 auto; display: flex; flex-direction: column; }
  .gap-24 { flex: none; height: 24px; }
  .gap-48 { flex: none; height: 48px; }
  .gap-56 { flex: none; height: 56px; }
  .headline { margin: 0; font-size: 24px; font-weight: 400; }
  .title-medium { margin: 0; font-size: 16px; font-weight: 400; }
  .strong { font-weight: 500; }

  /* Title bar: the 416px search field in the middle, a round back button at the start. */
  .search { display: flex; align-items: center; width: 416px; height: 34px; border: 1px solid var(--outline); border-radius: 8px; }
  .search:focus-within { border-color: var(--orange); box-shadow: inset 0 0 0 1px var(--orange); }
  .search-icon { width: 16px; height: 16px; margin: 0 8px 0 9px; opacity: .8; }
  .search input { flex: 1; min-width: 0; border: 0; outline: none; background: none; font: inherit; color: inherit; }
  .search input::placeholder { color: var(--dim); }
  .clear { display: grid; place-items: center; width: 32px; height: 32px; border: 0; background: none; border-radius: 8px; }
  .clear .sym { width: 16px; height: 16px; }
  .clear:disabled { opacity: .4; }
  .icon-btn { display: grid; place-items: center; width: 34px; height: 34px; flex: none; border: 0; border-radius: 50%; background: none; }
  .icon-btn .sym { opacity: .8; }
  .icon-btn:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }

  /* Buttons: 8px corners, 8px by 16px inside; Install and Update all are yaru's green. */
  .btn {
    display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 16px; border: 0; border-radius: 8px; white-space: nowrap;
    background: none; line-height: 1;
  }
  .btn.green { background: var(--green); color: #fff; }
  .btn.green:hover { background-image: linear-gradient(rgb(255 255 255 / 8%), rgb(255 255 255 / 8%)); }
  .btn.green .sym { background: #fff; }
  .btn.outlined { border: 1px solid var(--outline); }
  .btn.outlined:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .btn:disabled { opacity: .5; }
  .btn.white { color: #fff; border: 1px solid #fff; }
  .btn.white:hover { background: rgb(255 255 255 / 10%); }

  /* Category banner (banner.dart): the slogan and its button, three icons on white tiles. */
  .banner { display: flex; align-items: center; height: 242px; padding: 48px; margin: 0 4px; border-radius: 8px; color: #fff; box-sizing: border-box; }
  .banner-text { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 24px; }
  .slogan { margin: 0; font-size: 24px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .banner-icons { flex: 1; display: flex; justify-content: space-evenly; }
  .icon-tile {
    display: grid; place-items: center; width: 64px; height: 64px; margin: 12px; padding: 8px; border: 0; border-radius: 8px; background: #fff;
    box-shadow: 0 0 24px rgb(0 0 0 / 10%); transition: transform 100ms;
  }
  .icon-tile:hover { transform: scale(1.5); }

  /* App cards (app_card.dart): 8px apart, a 4px margin, white with a hairline, 16px inside. */
  .grid { display: grid; gap: 8px; }
  .cell { padding: 4px; min-width: 0; }
  .card {
    display: flex; gap: 16px; width: 100%; height: 100%; padding: 16px; box-sizing: border-box; text-align: start;
    background: #fff; border: 1px solid var(--line); border-radius: 8px;
  }
  .card:hover { background: color-mix(in srgb, var(--fg) 10%, #fff); }
  .card-text { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
  .title-block { display: flex; flex-direction: column; justify-content: flex-end; gap: 4px; min-height: 56px; }
  .name { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .publisher { color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .summary { line-height: 1.3; min-height: 2.6em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .metric { font-size: 12px; }
  .app-icon { flex: none; border-radius: 12%; object-fit: cover; }
  .placeholder { flex: none; display: block; border-radius: 12%; background: #c8c7c7; }

  /* Explore's Categories: filled icons, 8px from their names, 6:1 cells 16px apart. */
  .section-title { margin: 56px 4px 24px; }
  .categories-grid { display: grid; gap: 16px; margin: 0 4px; }
  .category {
    display: flex; align-items: center; gap: 8px; aspect-ratio: 6 / 1; padding: 0 8px; border: 0; border-radius: 8px; background: none;
    text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .category:hover { background: color-mix(in srgb, var(--fg) 4%, transparent); }

  /* Search and category results (search_page.dart), and their empty page. */
  .results-title { margin: 24px 4px; }
  .empty { display: flex; flex-direction: column; gap: 8px; padding: 12vh 4px 0; }
  .empty p { margin: 0; }

  /* Details (snap_page.dart): the title row, actions, info bar and description, split by hairlines. */
  .details { display: flex; flex-direction: column; padding: 48px 4px 24px; }
  .title-row { display: flex; align-items: flex-start; gap: 16px; }
  .title-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .categories { margin-top: 4px; }
  .link { padding: 0; border: 0; background: none; color: var(--link); text-decoration: underline; text-align: start; cursor: pointer; }
  .actions { display: flex; align-items: center; gap: 16px; margin-top: 24px; min-height: 34px; }
  .spinner {
    width: 12px; height: 12px; border: 2px solid var(--orange); border-right-color: transparent; border-radius: 50%;
    animation: spin 1s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .change { display: flex; flex-direction: column; margin-left: -8px; }
  .pct { font-size: 12px; }
  hr { width: 100%; margin: 32px 0; border: 0; border-top: 1px solid var(--line); }
  .info { display: grid; gap: 32px 24px; margin: 0; }
  .info dt { font-weight: 400; }
  .info dd { margin: 4px 0 0; font-weight: 500; }
  .links { display: flex; flex-direction: column; gap: 4px; }
  .description { margin-top: 24px; line-height: 1.5; }
  .description p { margin: 0 0 12px; }
  .description ul { margin: 0 0 24px; padding-left: 20px; }

  /* Manage (manage_page.dart): the updates row, then the installed apps in one bordered group. */
  .manage-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .manage-buttons { display: flex; gap: 10px; }
  .installed { margin: 0; padding: 0; list-style: none; border: 1px solid var(--outline); border-radius: 8px; }
  .installed li { display: flex; align-items: center; gap: 12px; min-height: 54px; padding: 8px 16px; }
  .installed li + li { border-top: 1px solid var(--outline); }
  .row-name, .row-when { flex: 2; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row-fill { flex: 2; }

  /* About: the 256px logo, the name, the community link and the copyright at the bottom. */
  .about { display: flex; flex-direction: column; align-items: flex-start; min-height: 100%; }
  .about-name { margin-top: 25px; }
  .about p { margin: 0 0 10px; }
  .community { display: flex; flex-direction: column; gap: 2px; }
  .footer { margin-top: auto !important; padding: 24px 0; }

  /* The snackbar: black at 90%, white text, floating, round ends. */
  .snackbar {
    position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 14px 24px; border-radius: 34px;
    background: rgb(0 0 0 / 90%); color: #fff;
  }
</style>
