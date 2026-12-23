<svelte:options css="injected" />

<script lang="ts" module>
  // What every toolbar panel shares: the box, the rows, the sliding pages (PanelMultiView.sys.mjs)
  import type { Snippet } from 'svelte';
  import arrow from './icons/arrow-right.svg?url';
  import { parts, type Row as MenuRow } from './Menu.svelte';
  import type { Browser, Group, Mode, Tab } from './session.svelte';

  /** nav: the row has an arrow. With a run it opens a page, and the panel stays. */
  export type Row = Omit<MenuRow, 'run'> & { nav?: boolean; run?: (e: MouseEvent) => void; group?: number };
  export type Item = Row | 'sep' | { head: string };
  /** One page of a panel. bare: it brings its own padding. */
  export type View = { title?: string; body: Snippet; foot?: Snippet; bare?: boolean };
  export type PanelProps = {
    anchor: HTMLElement; b: Browser; tab: Tab; onclose: () => void;
    name: string; // which panel it is
    act: {
      open: (url: string, newTab?: boolean) => void; closeTab: (t: Tab) => void; newWindow: () => void; quit: () => void;
      about: () => void; reload: () => void; zoom: (step: -1 | 0 | 1) => void; find: () => void; search: (m: Mode, behind: boolean) => void;
      star: () => void; showToolbar: () => void; saved: (group?: boolean) => void; nameGroup: (g: Group) => void;
    };
  };
  const broken: Record<string, boolean> = $state({}); // site icons that did not load
  export { rows };
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { openLayer, type Layer } from '../../system/layers.svelte';
  import back from './icons/arrow-left.svg?url';

  let { anchor, onclose, views, path = $bindable(['main']), width = 22.35, lock = false, start = false, page, onescape }: {
    anchor: HTMLElement; onclose: () => void; views: Record<string, View>; path?: string[];
    width?: number; // in em, or 0 for as wide as its rows
    lock?: boolean; // every page keeps the main page's height (lockpanelvertical)
    start?: boolean; // the left edges line up, not the right ones
    onescape?: () => void; // the panel is a form: Escape cancels it, and the arrow keys stay in its fields
    page?: HTMLElement; // a page's own menu: it stays inside the page, as wide as its rows
  } = $props();
  const here = $derived(path.at(-1)!);
  let el = $state<HTMLElement>();
  let at = $state({ left: 0, top: 0, room: 0 });
  const wide = $derived((width * 44) / 3 + 2); // the text is 14⅔px, and the border is 1px
  let layer: Layer;
  onMount(() => {
    layer = openLayer();
    el!.showPopover(); // the top layer: a real panel is not cut off at its window's edge
    const r = (anchor.querySelector('.box') ?? anchor).getBoundingClientRect();
    if (page) {
      // panel-list.mjs setAlign: above the button when there is more room there
      const p = page.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = el!;
      const up = r.bottom - p.top > p.bottom - r.bottom && r.bottom + h + 10 > p.bottom;
      const top = Math.round(up ? Math.max(r.top - h, p.top + 10) : r.bottom);
      at = { left: Math.max(p.left, r.left + w > p.right ? r.right - w : r.left), top, room: (up ? r.top : p.bottom) - top - (up ? 0 : 10) };
      return layer.close;
    }
    // A popup's place and size are whole pixels, and it stays on the screen.
    const left = Math.round(start ? r.left : Math.round(r.right) - 1 / 3 - wide);
    const top = Math.round(r.bottom);
    at = { left: Math.max(0, Math.min(left, innerWidth - Math.round(wide))), top, room: innerHeight - top };
    return layer.close;
  });

  // The panel grows or shrinks to the page that slides in.
  let from = 0;
  $effect.pre(() => {
    void here;
    from = el?.offsetHeight ?? 0;
  });
  $effect(() => {
    void here;
    const to = el!.offsetHeight;
    if (!from || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el!.animate({ height: [`${from}px`, `${to}px`] }, { duration: 150, easing: 'cubic-bezier(.07, .95, 0, 1)' });
  });

  // PanelMultiView keyNavigation: the panel has the keys while it is open.
  function onkeydowncapture(e: KeyboardEvent): void {
    if (!layer.top() || !(onescape ? /^Escape$/ : /^(Escape|Arrow(Up|Down|Left|Right))$/).test(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const now = document.activeElement as HTMLElement;
    if (e.key === 'Escape') return (onescape ?? onclose)();
    if (e.key === 'ArrowLeft') return void (path.length > 1 && (path = path.slice(0, -1)));
    if (e.key === 'ArrowRight') return void (el!.contains(now) && now.querySelector('.nav') && now.click());
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const list = [...el!.querySelectorAll<HTMLElement>('.view:not([inert]) button:not(:disabled)')];
    const i = list.indexOf(now);
    list[i < 0 && step < 0 ? list.length - 1 : (i + step + list.length) % list.length].focus();
  }
  // A press outside closes it and still reaches what it hit. The button closes it by itself.
  const outside = (e: PointerEvent) => layer.top() && !el?.contains(e.target as Node) && !anchor.contains(e.target as Node) && onclose();
</script>

<svelte:window onpointerdown={outside} {onkeydowncapture} onblur={onclose} />

{#snippet rows(list: Item[], onclose: () => void)}
  {#each list as item, i (i)}
    {#if item === 'sep'}
      <div class="sep" role="separator"></div>
    {:else if 'head' in item}
      <h2 class="head">{item.head}</h2>
    {:else}
      {@const pick = (e: MouseEvent) => (item.nav && item.run ? item.run(e) : (onclose(), item.run?.(e)))}
      <button class="item" class:bold={item.bold} disabled={item.disabled} data-menu={item.group && 'grouprow'} data-group={item.group} onclick={pick} onauxclick={(e) => e.button === 1 && pick(e)}>
        {#if item.img && !broken[item.img]}<img src={item.img} alt="" onerror={() => (broken[item.img!] = true)} />
        {:else if item.icon}<span class="i" style:--i="url({item.icon})" style:color={item.color}></span>{/if}
        <span class="label">{#if item.key}{@const [a, k, b] = parts(item.label, item.key)}{a}<u>{k}</u>{b}{:else}{item.label}{/if}</span>
        {#if item.keys}<span class="keys">{item.keys}</span>{/if}
        {#if item.nav}<span class="i nav" style:--i="url({arrow})"></span>{/if}
      </button>
    {/if}
  {/each}
{/snippet}

<div
  class="panel fx-panel" class:lock class:own={page} popover="manual" role="menu" tabindex="-1" bind:this={el}
  style:width={page || !width ? 'max-content' : `${Math.round(wide)}px`} style:left="{at.left}px" style:top="{at.top}px" style:max-height={at.room ? `${at.room}px` : 'none'}
>
  {#each Object.entries(views) as [name, view] (name)}
    <div
      class="view" class:flow={name === (lock ? 'main' : here)} class:off={name !== here} class:before={path.includes(name)}
      class:titled={view.title} class:bare={view.bare} inert={name !== here}
    >
      {#if view.title}
        <div class="header">
          {#if name !== 'main'}<button class="back" title="Back" aria-label="Back" onclick={() => (path = path.slice(0, -1))}><span class="i" style:--i="url({back})"></span></button>{/if}
          <h1>{view.title}</h1>
        </div>
        <div class="sep first" role="separator"></div>
      {/if}
      <div class="body">{@render view.body()}</div>
      {@render view.foot?.()}
    </div>
  {/each}
</div>

<style>
  .panel {
    position: fixed; inset: auto; max-width: 100vw; margin: 0; padding: 0; box-sizing: border-box;
    display: flex; flex-direction: column; overflow: hidden;
    background: var(--field-focus-bg); color: var(--field-focus-text); border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
    border-radius: 24px; box-shadow: 0 0 4px hsl(0 0% 0% / .2); font: 14.6667px var(--font); outline: none;
    animation: show 150ms cubic-bezier(.2, 0, 0, 1);
  }
  @keyframes show { from { opacity: 0; transform: translateY(-4px) scale(.96); } }
  .view {
    position: absolute; inset: 0 0 auto; max-height: 100%; box-sizing: border-box; padding: 8px 0; display: flex; flex-direction: column;
    transition: transform 150ms cubic-bezier(.07, .95, 0, 1), visibility 0s;
  }
  .view.flow { position: relative; min-height: 0; }
  .lock .view:not(.flow) { bottom: 0; }
  .view.titled { padding-top: 0; }
  .view.bare { padding: 0; }
  .view.off { visibility: hidden; transform: translateX(100%); transition: transform 150ms cubic-bezier(.07, .95, 0, 1), visibility 0s 150ms; }
  .view.off.before { transform: translateX(-100%); }
  .own { min-width: 12em; animation: none; user-select: none; }
  .own .view { padding: 8px 0 6.6667px; }
  .own :global(.item) { gap: 8px; padding: 8px 8.7px 8px 10.8px; }
  .own :global(button.item:hover:not(:disabled)) { background: var(--hover); }
  .own :global(button.item:active:not(:disabled)) { background: var(--press); }
  @media (prefers-reduced-motion: reduce) { .panel { animation: none; } .view, .view.off { transition: none; } }
  .body { flex: 1 1 auto; min-height: 0; overflow: hidden auto; scrollbar-width: none; }

  .header { flex: none; display: flex; align-items: center; min-height: 44px; padding: 8px; box-sizing: border-box; }
  .back { display: grid; place-items: center; width: 28px; height: 28px; padding: 6px; border: 0; border-radius: 16px; background: none; }
  h1 { flex: 1; margin: 0; font-size: inherit; font-weight: 600; line-height: 18px; text-align: center; overflow-wrap: anywhere; }
  .back + h1 { margin-right: 28px; }

  /* :where weighs nothing, so each panel's own styles win over these */
  :global {
    :where(.fx-panel) {
      .item {
        display: flex; align-items: center; gap: 7.3333px; width: calc(100% - 16px); min-height: 34px; margin: 0 8px; padding: 8px;
        box-sizing: border-box; border: 0; border-radius: 16px; background: none; color: inherit; font: inherit; text-align: start;
      }
      button.item:hover:not(:disabled), .back:hover, .ctl:hover, .dismiss:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
      button.item:active:not(:disabled), .back:active, .ctl:active, .dismiss:active { background: color-mix(in srgb, currentColor 30%, transparent); }
      .item:disabled { color: inherit; opacity: .5; }
      .item.bold { font-weight: 600; }
      .item img { width: 16px; height: 16px; flex: none; }
      .label { flex: 1; min-width: 0; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .keys, .head { color: color-mix(in srgb, currentColor 69%, transparent); }
      .head { min-height: 24px; margin: 0 8px; padding: 5px 8px 3px; box-sizing: border-box; font-size: 13.2px; font-weight: 400; line-height: 16px; }
      .i { display: block; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / contain no-repeat; flex: none; }
      .nav { opacity: .6; }
      .sep { flex: none; padding: 4px 8px; }
      .sep.first { padding-top: 0; }
      .sep::before { content: ''; display: block; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
      u { text-decoration-thickness: 1px; }

      .card { border-radius: 12px; line-height: 18px; background: light-dark(#e7e1f8, #3e315f); color: light-dark(#271c48, #f5ecff); }
      .heading { font-weight: 600; }
      .link { padding: 0; border: 0; background: none; color: var(--link); font: inherit; text-decoration: underline; }
      .dismiss { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; }
      .btn {
        height: 32px; padding: 0 15.6667px; border: 0; border-radius: 16px; background: var(--accent); color: #fff;
        font: inherit; font-weight: 600; white-space: nowrap;
      }
      .btn:hover { background: color-mix(in srgb, black 10%, var(--accent)); }
      .btn:active { background: color-mix(in srgb, black 20%, var(--accent)); }
      button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
      :is(.link, .btn):focus-visible { outline-offset: 1px; }
    }
  }
</style>
