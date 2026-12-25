<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import Popover from './Popover.svelte';
  import SearchEntry from './SearchEntry.svelte';
  import './adw.css';

  // AdwComboRow (adw-combo-row.ui/.c, libadwaita 1.9): the row shows the selected item, its popover lists them all.
  let { title, subtitle, items, selected = $bindable(), search = false, disabled = false, value, header, item: line }: {
    title: string;
    subtitle?: string;
    items: string[];
    selected: number;
    search?: boolean;
    disabled?: boolean;
    /** Its own drawing of the value, of a line over the list, and of each item (factory and header-factory). */
    value?: Snippet;
    header?: Snippet;
    item?: Snippet<[number]>;
  } = $props();

  const many = $derived(items.length > 1); // one item: nothing to choose, no arrow
  let row = $state<HTMLButtonElement>();
  let arrow = $state<HTMLElement>();
  let at = $state<{ x: number; y: number } | null>(null);
  let query = $state('');
  // search_stop_cb: Esc first drops the filter, and only closes once there is none.
  let filtering = $state(true);
  let scrolled = $state(false);
  const shown = $derived(
    items.map((name, i) => ({ name, i })).filter(({ name }) => !filtering || name.toLowerCase().includes(query.toLowerCase())),
  );

  function toggle() {
    if (at) return void (at = null);
    const r = arrow!.getBoundingClientRect();
    at = { x: r.left + r.width / 2, y: r.bottom }; // the popover's parent is arrow_box
    query = '';
    filtering = true; // each opening starts with the filter on
    scrolled = false;
  }

  function pick(i: number) {
    selected = i;
    at = null; // a pick closes the popover
    row?.focus();
  }

  function onsearchkey(e: KeyboardEvent) {
    if (e.key === 'Escape' && filtering) filtering = false;
    else if (e.key === 'ArrowDown') (e.currentTarget as HTMLElement).closest('.contents')?.querySelector<HTMLElement>('.item')?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  function onlistkey(e: KeyboardEvent) {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.item')];
    const next = items[items.indexOf(document.activeElement as HTMLElement) + step];
    if (!step || !next) return;
    e.preventDefault();
    next.focus();
  }
</script>

<button bind:this={row} class="adw-row" class:activatable={many} class:has-open-popup={at} aria-haspopup="listbox" aria-expanded={!!at} {disabled} onclick={() => many && toggle()}>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  <span class="value">{#if value}{@render value()}{:else}{items[selected]}{/if}</span>
  {#if many}<span bind:this={arrow} class="sym" style:--icon={`url(${icon('pan-down-symbolic')})`}></span>{/if}
</button>

{#if at && row}
  <Popover anchor={row} point={at} label={title} menu role="dialog" onclose={() => (at = null)} refocus={() => row?.focus()}>
    {#if search}
      <div class="searchbar"><SearchEntry chars={6} bind:value={query} oninput={() => (filtering = true)} onkeydown={onsearchkey} /></div>
    {/if}
    <div class="list" class:scrolled role="listbox" aria-label={title} onkeydown={onlistkey} onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 0)}>
      {@render header?.()}
      {#each shown as item (item.i)}
        <button class="item" role="option" aria-label={line && item.name} aria-selected={item.i === selected} onclick={() => pick(item.i)}>
          {#if line}{@render line(item.i)}{:else}<span class="label">{item.name}</span>{/if}
          <span class="sym" class:on={item.i === selected} style:--icon={`url(${icon('object-select-symbolic')})`}></span>
        </button>
      {/each}
    </div>
  </Popover>
{/if}

<style>
  .titles { flex: 1; min-width: 0; }
  .value { margin-inline: 2px; } /* the value is the list's label in an inline listview row, 2px in */
  .searchbar { display: grid; margin: 6px; } /* .combo-searchbar */
  /* scrolledwindow: natural width, at most 400px of content. */
  .list {
    display: flex; flex-direction: column; max-height: 400px; overflow-y: auto;
    padding: 6px 0; /* popover.menu scrolledwindow > listview */
    min-height: 44px; /* the scrollbar's minimum: a 26px slider in 9px trough margins */
  }
  .searchbar + .list.scrolled { box-shadow: inset 0 1px color-mix(in srgb, var(--adw-shade) 75%, transparent); } /* undershoot.top */
  /* popover.menu scrolledwindow > listview > row: 6px in, 9px 12px padding, the tick 6px after the label. */
  .item { display: flex; align-items: center; gap: 6px; margin: 0 6px; padding: 9px 12px; border-radius: 9px; outline: none; text-align: left; }
  .item:hover { background-color: color-mix(in srgb, currentColor 10%, transparent); }
  .item:active { background-color: color-mix(in srgb, currentColor 19%, transparent); }
  /* max-width-chars 20, at Pango's 8px approximate char width in Ubuntu Sans 11pt. */
  .value, .label { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .item .sym { opacity: 0; } /* every item keeps room for the tick */
  .item .sym.on { opacity: 1; }
</style>
