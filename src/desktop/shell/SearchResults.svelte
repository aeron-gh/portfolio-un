<svelte:options css="injected" />
<script lang="ts">
  // The Overview's search results: search.js, and what each app answers.
  import type { CatalogApp } from '../apps/app-center/catalog';
  import { openPath } from '../apps/opener';
  import { TEST_MODE, appById, availableApps, isAvailable, type AppEntry, type AppId } from '../apps/registry';
  import { pageIcon } from '../apps/settings/page-icon';
  import { searchPages } from '../apps/settings/pages';
  import { fsState } from '../fs/fs.svelte';
  import { HOME } from '../fs/vfs';
  import find from '../apps/icons/edit-find-symbolic.svg?url';
  import { icon } from '../icons';
  import { prefs } from '../system/prefs.svelte';
  import { asked } from '../system/search-providers';
  import { systemAction } from '../system/actions';
  import { dispatch } from '../system/session.svelte';
  import { settings } from '../system/settings.svelte';
  import { launch } from '../wm/wm.svelte';
  import { hideOverview, overview } from './overview.svelte';
  import { icon as panelIcon } from './panel-icons';
  import { highlight, MAX_ROWS, nearest, searchActions, searchApps, type Action } from './search';

  type Row = { id: string; name: string; description: string; image?: string; symbol?: string; run: () => void };
  type Section = { app: AppEntry; rows: Row[]; total: number; /** launchSearch: the same search in the app itself */ more: () => void };

  const text = $derived(overview.query.trim().split(/\s+/).join(' '));
  const words = $derived(text.split(' '));
  const on = $derived(asked(prefs).filter((id) => (id === 'settings' ? isAvailable(appById(id)) : appById(id).built || TEST_MODE)));

  // The two that need code of their own, which comes with the first search.
  let filesSearch = $state.raw<typeof import('../apps/files/shell-search') | null>(null);
  let store = $state.raw<typeof import('../apps/app-center/store') | null>(null);
  void import('../apps/files/shell-search').then((m) => (filesSearch = m));
  void import('../apps/app-center/store').then((m) => (store = m));
  const catalog: CatalogApp[] = JSON.parse(document.getElementById('catalog')?.textContent || '[]');
  /** snapd is asked half a second after the last key, and its old answer stays until then. */
  let snapQuery = $state('');
  $effect(() => {
    const next = text;
    const timer = setTimeout(() => (snapQuery = next), 500);
    return () => clearTimeout(timer);
  });
  let broken = $state<Record<string, boolean>>({});

  const answers: Partial<Record<AppId, () => { rows: Row[]; total: number; more: () => void }>> = {
    settings() {
      const pages = searchPages(text);
      const rows = pages.slice(0, MAX_ROWS).map((p) => ({ id: p.id, name: p.name, description: p.description, symbol: pageIcon(p), run: () => void launch('settings', { page: p.id }) }));
      return { rows, total: pages.length, more: () => void launch('settings', { search: text }) };
    },
    files() {
      void fsState.version;
      const hits = filesSearch?.find(text) ?? [];
      const rows = hits.slice(0, MAX_ROWS).map(({ path }) => ({ id: path, ...filesSearch!.describe(path), run: () => void openPath(path) }));
      const search = { text, types: [], date: null };
      return { rows, total: hits.length, more: () => void launch('files', { path: HOME, saved: { search, global: true } }) };
    },
    'app-center'() {
      const installed = store?.loadInstalled(globalThis.localStorage ?? null) ?? {};
      const apps = store && !settings.airplane ? store.search(catalog, snapQuery).filter((a) => installed[a.id] === undefined) : [];
      const rows = apps.slice(0, MAX_ROWS).map((a) => ({
        id: a.id,
        name: a.id,
        description: a.description,
        ...(broken[a.publisher] ? { symbol: panelIcon('application-vnd.snap-symbolic') } : { image: `https://github.com/${a.publisher}.png?size=48` }),
        run: () => void launch('app-center', { app: a.id }),
      }));
      return { rows, total: apps.length, more: () => void launch('app-center', { search: text }) };
    },
    firefox() {
      const run = () => void Promise.all([import('../apps/web'), import('../apps/firefox/url')]).then(([{ openUrl }, { searchUrl }]) => openUrl(searchUrl(text)));
      return { rows: [{ id: 'web', name: 'Search online', description: `Search "${text}" on the web`, symbol: find, run }], total: 1, more: run };
    },
  };

  let width = $state(0);
  function act(id: Action['id']) {
    if (id === 'lock') dispatch('lock');
    else if (id !== 'screenshot') systemAction(id);
  }
  type Tile = { id: string; name: string; image?: string; symbol?: string; run: () => void };
  // AppSearchProvider: at most 6, in one row (GridSearchResults), as many as fit.
  const tiles = $derived<Tile[]>(
    [
      ...searchApps(availableApps(), text).map((a) => ({ id: a.id, name: a.name, image: icon(a.icon), run: () => void launch(a.id) })),
      ...searchActions(text).map((a) => ({ id: a.id, name: a.name, symbol: panelIcon(a.icon), run: () => act(a.id) })),
    ].slice(0, width ? Math.min(6, Math.max(1, Math.floor((width + 30) / 142))) : 6),
  );
  const sections = $derived<Section[]>(on.map((id) => ({ app: appById(id), ...answers[id]!() })).filter((s) => s.rows.length));
  const waiting = $derived((on.includes('files') && !filesSearch) || (on.includes('app-center') && snapQuery !== text));

  function go(run: () => void) {
    run();
    hideOverview();
  }

  let root = $state<HTMLElement>();
  /** The keys the search entry gives to the results. True: it was one of them. */
  export function key(e: KeyboardEvent): boolean {
    const all = [...(root?.querySelectorAll<HTMLElement>('button') ?? [])];
    const first = all.find((b) => b.classList.contains('first'));
    const inEntry = !root?.contains(document.activeElement);
    const from = inEntry ? first : (document.activeElement as HTMLElement);
    if (e.key === 'Enter') {
      if (!inEntry) return false;
      first?.click();
    } else if (e.key === 'Tab') {
      const to = inEntry && e.shiftKey ? all.at(-1) : from && all[all.indexOf(from) + (e.shiftKey ? -1 : 1)];
      to?.focus();
    } else if (e.key.startsWith('Arrow')) {
      const field = e.target as HTMLInputElement;
      if (inEntry && !(e.key === 'ArrowDown' || (e.key === 'ArrowRight' && field.selectionEnd === field.value.length))) return false;
      if (from) all[nearest(from.getBoundingClientRect(), all.map((b) => b.getBoundingClientRect()), e.key)]?.focus();
    } else return false;
    return true;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="search-results" role="presentation" bind:this={root} onclick={(e) => e.target === e.currentTarget && hideOverview()}>
  {#if !tiles.length && !sections.length}
    <p class="search-statustext">{waiting ? 'Searching' : 'No results'}</p>
  {:else}
    <div class="content" bind:clientWidth={width}>
      {#if tiles.length}
        <div class="grid-results" role="list" aria-label="Apps">
          {#each tiles as t, i (t.id)}
            <button class="overview-tile" class:first={i === 0} onclick={() => go(t.run)}>
              {#if t.symbol}<span class="action"><span class="sym" style:--icon={`url(${t.symbol})`}></span></span>
              {:else}<img src={t.image} alt="" width="64" height="64" draggable="false" />{/if}
              <span class="tile-label">{t.name}</span>
            </button>
          {/each}
        </div>
      {/if}
      {#each sections as { app, rows, total, more }, s (app.id)}
        <section class="search-section-content" aria-label={app.name}>
          <button class="provider" onclick={() => go(more)}>
            <img src={icon(app.icon)} alt="" width="32" height="32" draggable="false" />
            <span class="details"><span>{app.name}</span>{#if total > rows.length}<span>{total - rows.length} more</span>{/if}</span>
          </button>
          <ul>
            {#each rows as r, i (r.id)}
              <li>
                <button class="list-search-result" class:first={!tiles.length && s === 0 && i === 0} onclick={() => go(r.run)}>
                  {#if r.symbol}<span class="sym" style:--icon={`url(${r.symbol})`}></span>
                  {:else}<img src={r.image} alt="" width="24" height="24" draggable="false" onerror={() => app.id === 'app-center' && (broken[catalog.find((a) => a.id === r.id)!.publisher] = true)} />{/if}
                  <span class="title">{r.name}</span>
                  <span class="description">{#each highlight(r.description.split('\n')[0], words) as part, k (k)}{#if part.bold}<b>{part.text}</b>{:else}{part.text}{/if}{/each}</span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* search.js with the compiled Yaru values. */
  .search-results { position: absolute; inset: 75px 0 0 0; display: flex; flex-direction: column; align-items: center; padding: 0 4px; overflow: hidden auto; scrollbar-width: none; color: #f2f2f2; }
  .search-statustext { margin-top: 18vh; font-size: 1.818em; font-weight: 550; color: rgb(242 242 242 / .8); }
  /* Each section ends in a separator that is 8px high and cannot be seen. */
  .content { display: flex; flex-direction: column; gap: 26px; width: 100%; max-width: calc(1044px + mod(100%, 2px)); padding-bottom: 26px; } /* MaxWidthBox takes a whole pixel off each side */
  .grid-results { display: flex; gap: 30px; justify-content: center; }
  .overview-tile { flex: none; display: grid; justify-items: center; gap: 6px; width: 112px; padding: 12px; border-radius: 24px; }
  .action { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: rgb(242 242 242 / .1); }
  .action .sym { width: 48px; height: 48px; }
  .tile-label { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .search-section-content { display: flex; margin: 0 12px; padding: 12px; border: 2px solid transparent; border-radius: 24px; background: #373737; }
  .provider, .list-search-result { padding: 6px; border-radius: 13.2px; text-align: left; }
  .provider { flex: none; align-self: flex-start; display: flex; align-items: center; gap: 12px; margin-right: 4px; }
  .details { display: flex; flex-direction: column; width: 120px; }
  .details span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  ul { list-style: none; flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 6px; }
  .list-search-result { display: flex; align-items: center; width: 100%; white-space: nowrap; }
  .list-search-result > .sym { width: 24px; height: 24px; }
  .title { margin-left: 12px; }
  .description { min-width: 0; margin-left: 6px; overflow: hidden; text-overflow: ellipsis; color: #a5a5a5; }
  button { outline: none; transition: background-color 100ms; }
  .overview-tile { --rest: rgb(34 34 34 / .25); --selected: #363636; --hover: #343434; --active: #393939; }
  .provider, .list-search-result { --rest: rgb(55 55 55 / .25); --selected: #4b4b4b; --hover: #494949; --active: #4e4e4e; }
  button:hover { background: var(--hover); }
  button:active { background: var(--active); }
  /* highlightDefault: Enter opens the first result while the typing goes on. */
  :global(.ov-front:has(.search-entry:focus)) .first { background: var(--selected); }
  button:focus { background: color-mix(in srgb, var(--focus-base) 5%, var(--rest)); box-shadow: inset 0 0 0 2px var(--focus-ring); }
  button:focus:hover { background: color-mix(in srgb, var(--focus-base) 5%, var(--hover)); }
</style>
