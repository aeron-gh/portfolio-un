<svelte:options css="injected" />

<script lang="ts">
  // What the bookmarks toolbar holds (browserPlacesViews.js PlacesToolbar, #placesContext)
  import { launch } from '../../wm/wm.svelte';
  import globe from './icons/defaultFavicon.svg?url';
  import folder from './icons/folder.svg?url';
  import type { MenuItem } from './Menu.svelte';
  import { bookmarksToolbar, containers } from './menus';
  import Panel, { rows } from './Panel.svelte';
  import { copy, marks, prefs, type Mark } from './session.svelte';
  import { bestTitle } from './url';

  type Props = { onopen: (url: string, newTab: boolean) => void; onmenu: (e: MouseEvent, items: MenuItem[]) => void; onedit: (mark: Mark | 'new') => void };
  let { onopen, onmenu, onedit }: Props = $props();
  const inside = (f: Mark['folder']) => marks.filter((m) => m.folder === f).reverse();
  const bar = $derived(inside('toolbar'));
  const other = $derived(inside('other'));
  const name = (m: Mark) => m.title || bestTitle(m.url);
  let broken: Record<string, boolean> = $state({});
  let more = $state<HTMLElement>();
  let open = $state(false);

  const remove = (m: Mark) => void marks.splice(marks.indexOf(m), 1);
  const add: MenuItem[] = [{ label: 'Add Bookmark…', key: 'k', run: () => onedit('new') }, { label: 'Add Folder…', key: 'F' }, { label: 'Add Separator', key: 'S' }, 'sep'];
  const end = (): MenuItem[] => [
    bookmarksToolbar(),
    { label: 'Show Other Bookmarks', key: 'h', disabled: !other.length, check: prefs.other, run: () => (prefs.other = !prefs.other) },
    { label: 'Manage Bookmarks', key: 'M' },
  ];
  const paste: MenuItem = { label: 'Paste', key: 'P', disabled: true };
  function oncontextmenu(e: MouseEvent): void {
    e.preventDefault();
    e.stopPropagation();
    const m = bar[Number((e.target as Element).closest<HTMLElement>('[data-at]')?.dataset.at ?? -1)];
    onmenu(e, m ? [
      { label: 'Open in New Tab', key: 'w', run: () => onopen(m.url, true) },
      { label: 'Open in New Container Tab', key: 'i', sub: containers },
      { label: 'Open in New Window', key: 'N', run: () => void launch('firefox', { url: m.url }) },
      { label: 'Open in New Private Window', key: 'v' },
      'sep',
      { label: 'Edit Bookmark…', key: 'E', run: () => onedit(m) },
      { label: 'Delete Bookmark', key: 'D', run: () => remove(m) },
      'sep',
      { label: 'Cut', key: 't' },
      { label: 'Copy', key: 'C', run: () => copy(m.url) },
      paste, 'sep', ...add, ...end(),
    ] : [
      { label: 'Open All Bookmarks', key: 'O', disabled: !bar.length, run: () => bar.forEach((v) => onopen(v.url, true)) },
      'sep', ...add, paste, 'sep', ...end(),
    ]);
  }
</script>

{#snippet picture(m: Mark)}
  {#if m.icon && !broken[m.icon]}<img src={m.icon} alt="" onerror={() => (broken[m.icon] = true)} />{:else}<span class="i" style:--i="url({globe})"></span>{/if}
{/snippet}
{#snippet list()}
  {@render rows(other.map((m) => ({ label: name(m), img: m.icon, icon: globe, run: (e) => onopen(m.url, e.ctrlKey || e.button === 1) })), () => (open = false))}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="items" {oncontextmenu}>
  {#each bar as m, i (m)}
    <button class="mark" data-at={i} title={`${name(m)}\n${m.url}`} onclick={(e) => onopen(m.url, e.ctrlKey)} onauxclick={(e) => e.button === 1 && onopen(m.url, true)}>
      {@render picture(m)}<span class="label">{name(m)}</span>
    </button>
  {:else}
    <span class="empty">For quick access, place your bookmarks here on the bookmarks toolbar. <button class="link">Manage bookmarks…</button></span>
  {/each}
  {#if other.length && prefs.other}
    <button class="mark other" class:open bind:this={more} onclick={() => (open = !open)}><span class="i" style:--i="url({folder})"></span><span class="label">Other Bookmarks</span></button>
  {/if}
</div>
{#if open}<Panel anchor={more!} start width={0} onclose={() => (open = false)} views={{ main: { body: list } }} />{/if}

<style>
  .items { flex: 1; min-width: 0; display: flex; align-items: center; height: 100%; }
  .empty { margin: 0 1.8333px; padding: 4px 3.6667px; line-height: 18px; white-space: nowrap; overflow: hidden; }
  .link { margin-left: .68px; padding: 0; border: 0; background: none; color: var(--link); text-decoration: underline; }
  .mark {
    flex: none; display: flex; align-items: center; gap: 3.6667px; max-width: 13em; margin: 0 1.8333px; padding: 4px 3.6667px; border: 0;
    border-radius: 24px; background: none; line-height: 18px;
  }
  .mark:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .mark:active, .mark.open { background: color-mix(in srgb, currentColor 30%, transparent); }
  .other { margin-left: auto; }
  .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  img, .i { flex: none; width: 16px; height: 16px; }
  .i { background: currentColor; mask: var(--i) center / contain no-repeat; }
</style>
