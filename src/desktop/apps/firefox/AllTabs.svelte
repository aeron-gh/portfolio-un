<svelte:options css="injected" />

<script lang="ts">
  // The tab list button's panel (browser.xhtml #allTabsMenu-allTabsView, TabsList.sys.mjs)
  import globe from './icons/defaultFavicon.svg?url';
  import close from './icons/close.svg?url';
  import info from './icons/info.svg?url';
  import loading from './icons/loading.svg?url';
  import { groupRow, groupRows, show } from './groups';
  import { containers } from './menus';
  import { LOCAL } from './engines';
  import Panel, { rows, type Item, type PanelProps } from './Panel.svelte';
  import type { Tab } from './session.svelte';
  import { labelFor } from './url';

  let { anchor, b, act, onclose }: PanelProps = $props();
  let path = $state(['main']);
  // ponytail: the open tab is kept, then the first one, where Firefox keeps the last one looked at
  const dupes = $derived.by((): Tab[] => {
    const seen = new Set<string>();
    return b.tabs.toSorted((x, y) => +(y.id === b.active) - +(x.id === b.active)).filter((t) => {
      const twin = seen.has(t.url);
      seen.add(t.url);
      return twin && !t.pinned;
    });
  });
  const groups = $derived(groupRows(b));
  const top = $derived<Item[]>([
    { label: 'Search All Tabs', keys: 'Ctrl+Shift+A', run: () => act.search(LOCAL[1], false) },
    ...(dupes.length ? [{ label: 'Close Duplicate Tabs', run: () => dupes.forEach(act.closeTab) }] : []),
    { label: 'New Container Tab', nav: true, run: () => (path = ['main', 'containers']) },
    'sep',
    ...(groups.length ? [
      { head: 'Recent tab groups' }, ...groups.slice(0, groups.length > 5 ? 4 : 5), // MAX_INITIAL_ITEMS
      ...(groups.length > 5 ? [{ label: 'Show All', nav: true, run: () => (path = ['main', 'groups']) }] : []), 'sep' as const,
    ] : []),
    { head: 'Current window' },
  ]);
</script>

<Panel {anchor} {onclose} bind:path views={{ main: { body: main }, containers: { title: 'New Container Tab', body: list }, groups: { title: 'Tab groups', body: all } }} />

{#snippet main()}
  {@render rows(top, onclose)}
  {#each b.tabs as t, i (t.id)}
    {@const g = t.group}
    {#if g && g !== b.tabs[i - 1]?.group}{@render rows([{ ...groupRow(g), group: g.id, run: () => show(g) }], onclose)}{/if}
    {#if !g?.folded || t.id === b.active}
    <div class="tab-row" class:grouped={g} data-menu="tab" data-tab={t.id}>
      <button class="item" class:bold={t.id === b.active} onclick={() => (onclose(), (b.active = t.id))} onauxclick={(e) => e.button === 1 && act.closeTab(t)}>
        {#if t.loading}<span class="i busy" style:--i="url({loading})"></span>
        {:else if t.icon && t.icon !== info}<img src={t.icon} alt="" onerror={() => (t.icon = '')} />
        {:else}<span class="i" style:--i="url({t.icon || globe})"></span>{/if}
        <span class="label">{t.title || labelFor(t.url)}</span>
      </button>
      {#if !t.pinned}<button class="shut" title="Close tab" aria-label="Close {t.title || labelFor(t.url)}" onclick={() => act.closeTab(t)}><span class="i" style:--i="url({close})"></span></button>{/if}
    </div>
    {/if}
  {/each}
  {@render rows(['sep', { label: 'View All Tabs' }], onclose)}
{/snippet}
{#snippet all()}{@render rows(groups, onclose)}{/snippet}
{#snippet list()}{@render rows(containers, onclose)}{/snippet}

<style>
  /* .all-tabs-item: the row and its close button share one hover shape */
  .tab-row { display: flex; margin: 0 8px; border-radius: 16px; }
  .grouped { margin-left: 32px; }
  .tab-row:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .tab-row .item { flex: 1; min-width: 0; width: auto; margin: 0; }
  .tab-row button.item:hover:not(:disabled) { background: none; }
  .shut { flex: none; width: 32px; height: 34px; padding: 8px; border: 0; border-radius: 16px; background: none; }
  .shut:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .shut:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .busy { opacity: .7; }
</style>
