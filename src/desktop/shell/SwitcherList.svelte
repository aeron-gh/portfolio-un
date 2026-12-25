<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts" module>
  /** With an icon, with a short name in big letters, or as a window. wins: an app's windows. */
  export type SwitcherItem = { id: string; label: string; icon?: string; symbol?: string; wins?: string[] };

  // switcherPopup.js: the pointer is ignored for 500ms after the list appears and after each key press or scroll, so a
  // list that opens under a resting pointer does not jump to the item there.
  let mouseActive = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function disableHover() {
    mouseActive = false;
    clearTimeout(timer);
    timer = setTimeout(() => (mouseActive = true), 500);
  }
</script>

<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { icon } from '../icons';
  import { dockArt } from './dock-art';
  import { scrollTo } from './switcher-list';

  let { items, selected, onpick, onhover, size = 96, width = size + 30, second = false, outline = false, picture, title }: {
    items: SwitcherItem[];
    selected: number;
    onpick: (id: string) => void;
    onhover?: (index: number) => void;
    size?: number;
    width?: number;
    /** The list under the list of apps. */
    second?: boolean;
    /** The arrow keys act on the second list, so the selected app is only a little lighter. */
    outline?: boolean;
    picture?: Snippet<[SwitcherItem]>;
    /** One title for all entries, under them. */
    title?: string;
  } = $props();

  onMount(() => {
    if (second) return;
    disableHover();
    addEventListener('keydown', disableHover, true);
    addEventListener('wheel', disableHover, true);
    return () => {
      clearTimeout(timer);
      removeEventListener('keydown', disableHover, true);
      removeEventListener('wheel', disableHover, true);
    };
  });

  let view = $state(0);
  let x = $state(0);
  const end = $derived(items.length * (width + 12) - 12 - view); // how far the row can scroll
  $effect(() => {
    if (view && selected >= 0) x = Math.max(0, Math.min(end, scrollTo(x, selected * (width + 12), width, view)));
  });
</script>

<div class="switcher-list" role="listbox" aria-label="Switcher">
  <div class="view" class:scrolls={end > 0} bind:clientWidth={view} style:--left={x > 0 ? '68px' : '0px'} style:--right={x < end ? '68px' : '0px'}>
    <div class="row" style:translate="{-x}px">
      {#each items as item, i (item.id)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          class="item-box"
          class:outline={outline && i === selected}
          role="option"
          tabindex="-1"
          aria-selected={i === selected}
          aria-label={item.label}
          data-id={item.id}
          style:width="{width}px"
          onclick={() => onpick(item.id)}
          onpointermove={() => mouseActive && onhover?.(i)}
        >
          {#if picture}{@render picture(item)}
          {:else}
            {#if item.symbol}<span class="symbol">{item.symbol}</span>{:else}<img src={dockArt(item.icon!, size) ?? icon(item.icon!)} alt="" width={size} height={size} draggable="false" />{/if}
            <span class="item-label">{item.label}</span>
          {/if}
          {#if item.wins && (item.wins.length > 1 || (outline && i === selected))}
            <svg class="more" class:bright={i === selected && item.wins.length > 1} viewBox="0 0 8 4" aria-hidden="true"><path d="M0 0H8L8.35.35 4 4.71-.35.35" /></svg>
          {/if}
        </div>
      {/each}
    </div>
  </div>
  {#if end > 0 && x > 0}<svg class="edge" viewBox="0 0 4 8" aria-hidden="true"><path d="M4 0V8L3.65 8.35-.71 4 3.65-.35" /></svg>{/if}
  {#if end > 0 && x < end}<svg class="edge right" viewBox="0 0 4 8" aria-hidden="true"><path d="M0 0V8L.35 8.35 4.71 4 .35-.35" /></svg>{/if}
  {#if title !== undefined}<span class="item-label title">{title}</span>{/if}
</div>

<style>
  /* .switcher-list in the compiled Yaru shell CSS (dark in both styles). */
  .switcher-list {
    position: relative; padding: 12px; max-width: 100%;
    border-radius: 28px; border: 1px solid rgb(255 255 255 / .02);
    background: var(--switcher-bg); color: #fff; box-shadow: 0 8px 8px 0 rgb(0 0 0 / .05);
  }
  :global(:root[data-style='dark']) .switcher-list { box-shadow: 0 8px 8px 0 rgb(0 0 0 / .2); }
  .view { overflow-x: clip; }
  /* .hfade: 68px that begin 2px outside, as measured. */
  .scrolls { mask: linear-gradient(to right, transparent -2px, #000 calc(var(--left) - 2px), #000 calc(100% + 2px - var(--right)), transparent calc(100% + 2px)); }
  .row { display: flex; gap: 12px; }
  .scrolls .row { transition: translate 100ms cubic-bezier(.25, .46, .45, .94); } /* POPUP_SCROLL_TIME, ease-out-quad */
  /* A square: the icon, the 18px name and the padding (switcherPopup.js squareItems). */
  .item-box { position: relative; display: grid; grid-template-columns: fit-content(100%); justify-content: center; justify-items: center; padding: 6px; border-radius: 16px; flex: none; }
  .item-box[aria-selected='true'] { background: rgb(255 255 255 / .2); }
  .item-box.outline { background: rgb(67 67 67); } /* :highlighted, #2f2f2f 8% lighter */
  .item-box.outline:hover { background: rgb(85 85 85); }
  .item-label, .symbol { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .item-label { position: relative; left: -.25px; line-height: 18px; } /* half a pixel is rounded down */
  .title { display: block; width: 0; min-width: 100%; margin-top: 12px; text-align: center; }
  .symbol { width: 0; min-width: max(96px, 100%); font-size: 34pt; line-height: 96px; text-align: center; text-indent: -.25px; }
  /* .switcher-arrow: under an app with more windows, and at the ends of a row that scrolls. Its 1px line is in the path. */
  svg { position: absolute; fill: #fff; }
  .more { left: calc(50% - 4px); bottom: -8px; width: 8px; height: 4px; }
  .more:not(.bright) { fill: rgb(255 255 255 / .8); }
  .edge { left: 5px; top: calc(50% - 4px); width: 4px; height: 8px; }
  .edge.right { left: auto; right: 5px; }
  .edge:has(~ .title) { margin-top: -15px; } /* the title does not count */
</style>
