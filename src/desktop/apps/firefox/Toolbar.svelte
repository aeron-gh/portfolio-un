<svelte:options css="injected" />

<script lang="ts">
  // What the bookmarks toolbar holds (browserPlacesViews.js PlacesToolbar, #placesContext)
  import { launch } from '../../wm/wm.svelte';
  import { grip } from './dragging';
  import { addLine, before, dirOf, end, inside, isDir, isLine, name, paste, remove, sort, take, type Edit, type Item } from './folders.svelte';
  import globe from './icons/defaultFavicon.svg?url';
  import folder from './icons/folder.svg?url';
  import Menu, { type MenuItem, type Row } from './Menu.svelte';
  import { bookmarksToolbar, containers } from './menus';
  import { clip, prefs, type Mark, type Spot } from './session.svelte';

  type Props = {
    onopen: (url: string, newTab: boolean) => void; onall: (urls: string[]) => void;
    onmenu: (e: MouseEvent, items: MenuItem[]) => void; onedit: (edit: Edit) => void;
  };
  let { onopen, onall, onmenu, onedit }: Props = $props();
  const bar = $derived(inside('toolbar'));
  const other = $derived(inside('other'));
  let broken: Record<string, boolean> = $state({});
  let open = $state<{ id: string; under: DOMRect; keyed: boolean } | null>(null); // the folder whose list shows

  const pages = (id: string) => inside(id).filter((i): i is Mark => !isDir(i) && !isLine(i));
  const all = (id: string) => onall(pages(id).map((m) => m.url));
  const show = (id: string, button: Element, keyed = false) => void (open = { id, under: button.getBoundingClientRect(), keyed });
  /** A folder's button takes drops, and opens under a drag. */
  const folderGrip = (id: string, item?: Item) => (el: HTMLElement) =>
    grip({ item, folder: id, show: (on) => (on ? show(id, el) : open?.id === id && (open = null)) })(el);
  /** With one list open, the pointer opens the next one. */
  function onmove(e: PointerEvent): void {
    const button = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.matches('.items [data-dir]')) as HTMLElement | undefined;
    if (button && button.dataset.dir !== open!.id) show(button.dataset.dir!, button);
  }

  function list(id: string): MenuItem[] {
    // A row that is no bookmark has its folder's menu.
    const menu = (e: MouseEvent) => context(e, dirOf(id) ?? 'other', end(id), true);
    const rows: MenuItem[] = inside(id).map((i): Row => ({
      label: isLine(i) ? '' : name(i), menu: (e) => context(e, i, before(i), true), of: i, grip: (show) => grip({ item: i, folder: id, show: (on) => show(on ? i : undefined) }),
      ...(isLine(i) ? { line: true } : isDir(i) ? { icon: folder, sub: list(i.id), run: () => all(i.id) } : { img: i.icon, icon: globe, run: (e) => onopen(i.url, !!(e?.ctrlKey || e?.button)) }),
    }));
    if (!rows.length) return [{ label: '(Empty)', disabled: true, menu, grip: () => grip({ folder: id, show: () => {} }) }];
    return pages(id).length > 1 ? [...rows, 'sep', { label: 'Open All in Tabs', run: () => all(id), menu }] : rows;
  }

  /** spot: where a new one goes. listed: in an open list, which stays for a delete, a sort and a new line. */
  function context(e: MouseEvent, of: Item | 'toolbar' | 'other', spot: Spot, listed = false): void {
    e.preventDefault();
    e.stopPropagation();
    const item = typeof of === 'string' ? undefined : of;
    const id = typeof of === 'string' ? of : isDir(of) ? of.id : '';
    const row = (label: string, key: string, run?: () => void, disabled = false): Row => ({ label, key, disabled, run: () => ((open = null), run?.()) });
    const put: MenuItem = { label: 'Paste', key: 'P', disabled: !clip.text, run: () => paste(spot) };
    const add = [row('Add Bookmark…', 'k', () => onedit({ dir: false, spot })), row('Add Folder…', 'F', () => onedit({ dir: true, spot })), { label: 'Add Separator', key: 'S', run: () => addLine(spot) }];
    const last: MenuItem[] = [
      bookmarksToolbar(),
      ...(listed ? [] : [{ label: 'Show Other Bookmarks', key: 'h', disabled: !other.length, check: prefs.other, run: () => (prefs.other = !prefs.other) }]),
      row('Manage Bookmarks', 'M'),
    ];
    const every = row('Open All Bookmarks', 'O', () => all(id), !!id && !pages(id).length);
    if (of === 'toolbar') return onmenu(e, [every, 'sep', ...add, 'sep', put, 'sep', ...last]);
    onmenu(e, [
      ...(item && isLine(item) ? [
        'sep' as const, // the real menu starts with it
        { label: 'Delete', key: 'D', run: () => remove(item) },
      ] : item && !isDir(item) ? [
        row('Open in New Tab', 'w', () => onopen(item.url, true)),
        { label: 'Open in New Container Tab', key: 'i', sub: containers },
        row('Open in New Window', 'N', () => void launch('firefox', { url: item.url })),
        row('Open in New Private Window', 'v'),
        'sep' as const,
        row('Edit Bookmark…', 'E', () => onedit({ dir: false, item })),
        { label: 'Delete Bookmark', key: 'D', run: () => remove(item) },
      ] : [
        every,
        'sep' as const,
        row('Edit Folder…', 'E', () => onedit({ dir: true, item }), !item),
        { label: 'Delete Folder', key: 'D', disabled: !item, run: () => remove(item!) },
        { label: 'Sort By Name', key: 'r', run: () => sort(id) },
      ]),
      'sep',
      { label: 'Cut', key: 't', disabled: !item, run: () => take(item!, true) },
      { label: 'Copy', key: 'C', run: () => item && take(item) },
      put, 'sep', ...add, 'sep', ...last,
    ]);
  }
  function oncontextmenu(e: MouseEvent): void {
    const { at, dir } = (e.target as Element).closest<HTMLElement>('.mark, .line')?.dataset ?? {};
    const item = bar[Number(at ?? -1)];
    if (item) context(e, item, before(item));
    else if (dir) context(e, 'other', end('other'));
    else context(e, 'toolbar', end('toolbar'));
  }
</script>

{#snippet button(id: string, title: string, at?: number, item?: Item)}
  <button
    class="mark" class:other={at === undefined} class:open={open?.id === id} data-dir={id} data-at={at} aria-haspopup="menu"
    onmousedown={(e) => !e.button && !e.ctrlKey && show(id, e.currentTarget)}
    onclick={(e) => (e.ctrlKey ? all(id) : !e.detail && show(id, e.currentTarget, true))} onauxclick={(e) => e.button === 1 && all(id)}
    {@attach folderGrip(id, item)}
  ><span class="i" style:--i="url({folder})"></span>{#if title}<span class="label">{title}</span>{/if}</button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="items" {oncontextmenu}>
  {#each bar as m, i (m)}
    {#if isDir(m)}{@render button(m.id, m.title, i, m)}
    {:else if isLine(m)}<div class="line" role="separator" aria-orientation="vertical" data-at={i} {@attach grip({ item: m, folder: 'toolbar', show: () => {} })}></div>
    {:else}
      <button
        class="mark" data-at={i} title={[m.title, m.url].filter(Boolean).join('\n')} aria-label={name(m)}
        onclick={(e) => onopen(m.url, e.ctrlKey)} onauxclick={(e) => e.button === 1 && onopen(m.url, true)}
        {@attach grip({ item: m, folder: 'toolbar', show: () => {} })}
      >
        {#if m.icon && !broken[m.icon]}<img src={m.icon} alt="" onerror={() => (broken[m.icon] = true)} />{:else}<span class="i" style:--i="url({globe})"></span>{/if}
        {#if m.title}<span class="label">{m.title}</span>{/if}
      </button>
    {/if}
  {:else}
    <span class="empty">For quick access, place your bookmarks here on the bookmarks toolbar. <button class="link">Manage bookmarks…</button></span>
  {/each}
  {#if other.length && prefs.other}{@render button('other', 'Other Bookmarks')}{/if}
</div>
{#if open && (open.id === 'other' ? other.length : dirOf(open.id))}
  {#key open.id}<Menu under={open.under} keyed={open.keyed} items={list(open.id)} {onmove} onclose={() => (open = null)} />{/key}
{/if}

<style>
  .items { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; height: 100%; }
  .empty { margin: 0 1.8333px; padding: 4px 3.6667px; line-height: 18px; white-space: nowrap; overflow: hidden; }
  .link { margin-left: .68px; padding: 0; border: 0; background: none; color: var(--link); text-decoration: underline; }
  .mark {
    flex: none; display: flex; align-items: center; gap: 3.6667px; max-width: 13em; margin: 0 1.8333px; padding: 4px 3.6667px; border: 0;
    border-radius: 24px; background: none; line-height: 18px;
  }
  .mark:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  :global(:root:not([data-dnd])) .mark:active, .mark.open { background: color-mix(in srgb, currentColor 30%, transparent); }
  .line { flex: none; box-sizing: content-box; width: 1px; height: 22.3333px; padding: 3.6667px; background: color-mix(in srgb, currentColor 69%, transparent) content-box; }
  .other { margin-left: auto; }
  .other .i { margin: 0 .2px 0 -.2px; } /* rounds to the pixel Firefox draws it on */
  .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  img, .i { flex: none; width: 16px; height: 16px; }
  .i { background: currentColor; mask: var(--i) center / contain no-repeat; }
</style>
