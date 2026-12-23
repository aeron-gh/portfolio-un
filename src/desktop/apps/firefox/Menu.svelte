<svelte:options css="injected" />

<script lang="ts" module>
  type Act = { label: string; disabled?: boolean; run?: (e?: MouseEvent) => void };
  /** A menu row: key is the letter Firefox underlines, icon a mask in color, img a site's own icon. */
  export type Row = Act & {
    key?: string; keys?: string; sub?: MenuItem[]; icon?: string; color?: string; img?: string;
    check?: boolean; radio?: boolean; badge?: string; bold?: boolean;
    menu?: (e: MouseEvent) => void; // its right-click
    line?: boolean; // drawn as a line, but with a right-click of its own
    of?: object; // what it stands for: an open submenu stays with it when rows move
    grip?: (show: (of?: object) => void) => Attachment<HTMLElement>; // makes it draggable. show opens the submenu of what it is given
  };
  /** A row, a line, or a row of icon buttons (#context-navigation). */
  export type MenuItem = Row | 'sep' | (Act & { icon: string })[];

  /** A label split around its access key, the letter drawn underlined. */
  export function parts(label: string, key?: string): [string, string, string] {
    if (!key) return [label, '', ''];
    const i = label.indexOf(key) >= 0 ? label.indexOf(key) : label.toLowerCase().indexOf(key.toLowerCase());
    // A key the label lacks is added after it in brackets, with no line: "Ask an AI Chatbot (Z)".
    return i < 0 ? [`${label} (${key.toUpperCase()})`, '', ''] : [label.slice(0, i), label[i], label.slice(i + 1)];
  }
</script>

<script lang="ts">
  // A XUL menupopup as Firefox draws it on Linux (menu.css, popup.css): system menu colours, 6px corners.
  import { onMount } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { openLayer, type Layer } from '../../system/layers.svelte';
  import Self from './Menu.svelte';
  import arrow from './icons/arrow-right.svg?url';

  type Props = {
    /** The pointer, in page coordinates. */
    x?: number; y?: number; items: MenuItem[]; onclose: () => void;
    /** A select's list: at least this wide, with this row lit first. */
    width?: number; first?: number;
    /** A toolbar button's list (.toolbar-menupopup): the button, and the pointer's moves outside the list. */
    under?: DOMRect; onmove?: (e: PointerEvent) => void;
    /** A submenu: the row it belongs to, and how it goes back there. */
    row?: DOMRect; keyed?: boolean; onback?: () => void; onenter?: () => void; soft?: boolean; live?: () => boolean;
  };
  let { x = 0, y = 0, width, first = -1, under, onmove, items, onclose, row, keyed = false, onback, onenter, soft = !!under, live }: Props = $props();

  const DELAY = 225; // measured: a submenu opens, and closes, this long after the pointer moves on
  let sheet = $state<HTMLElement>();
  let el = $state<HTMLElement>();
  let at = $state({ x: 0, y: 0 });
  // svelte-ignore state_referenced_locally
  let lit = $state.raw<unknown>(first); // the row under the pointer: what it stands for, or its number
  let held = $state.raw<unknown>(-1); // the row whose submenu shows, in the same way
  let openRow = $state<DOMRect>();
  let byKey = $state(false);
  let gone = $state(false); // pressed outside: nothing shows, and the sheet keeps that click from what is under it
  let timer = 0;
  let hovered = -1; // a row lights up when the pointer moves on it, not when it opens or shifts under a still one
  let broken: Record<string, boolean> = $state({}); // site icons that did not load
  let layer: Layer | null = null;
  const top = () => (live ?? layer!.top)(); // false under a row's own right-click menu

  // Rows can come, go and move while a menu shows, so none is remembered by its number.
  const idOf = (i: number): unknown => (items[i] as Row | undefined)?.of ?? i;
  const rowOf = (id: unknown): number => items.findIndex((_, i) => idOf(i) === id);
  const active = $derived(rowOf(lit));
  const open = $derived(rowOf(held));
  const light = (i: number) => void (lit = idOf(i));

  const isRow = (i: number) => items[i] !== 'sep' && !Array.isArray(items[i]) && !(items[i] as Row).line;
  const usable = (i: number) => isRow(i) && !(items[i] as Row).disabled;
  const gutter = $derived(items.some((it) => it !== 'sep' && !Array.isArray(it) && (it.check !== undefined || it.radio !== undefined)));

  onMount(() => {
    if (!row) layer = openLayer();
    if (keyed) light(items.findIndex((_, i) => usable(i)));
    return () => (layer?.close(), clearTimeout(timer));
  });

  $effect(() => {
    if (!row) sheet!.showPopover(); // the top layer: a real menu is not cut off at its window's edge
    const { width: w, height: h } = el!.getBoundingClientRect();
    // 3px off the pointer, or 6px off on the other side with no room.
    at = row
      ? { x: row.right + w > innerWidth ? row.left - w : row.right, y: Math.max(0, Math.min(row.top - (soft ? 9 : 5), innerHeight - h)) }
      : under // a button's list starts at its left edge, or with no room ends at its right one
      ? { x: Math.round(under.left) + w > innerWidth ? Math.max(0, Math.round(under.right) - w) : Math.round(under.left), y: Math.round(under.bottom) }
      : { x: x + 3 + w > innerWidth ? x - 6 - w : x + 3, y: y + 3 + h > innerHeight ? Math.max(0, y - 6 - h) : y + 3 };
  });

  function show(i: number, keys = false): void {
    clearTimeout(timer);
    const it = items[i];
    const sub = it && it !== 'sep' && !Array.isArray(it) && it.sub && !it.disabled;
    byKey = keys;
    if (sub) openRow = el!.children[i].getBoundingClientRect();
    held = sub ? idOf(i) : -1;
  }
  function enter(i: number): void {
    light(i);
    clearTimeout(timer);
    const id = idOf(i);
    if (open !== i) timer = window.setTimeout(() => show(rowOf(id)), DELAY);
  }
  function pick(i: number, keys = false, e?: MouseEvent): void {
    const it = items[i] as Row;
    // A folder opens all its pages on a middle click.
    if (it.sub && !(it.run && (e?.button || e?.ctrlKey))) return show(i, keys);
    onclose();
    it.run?.(e);
  }

  function onkeydown(e: KeyboardEvent): void {
    if (open >= 0 || gone || !top()) return; // the submenu has the keys
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const n = items.length;
      let i = active < 0 && step < 0 ? n : active;
      for (let k = 0; k < n; k++) if (usable((i = (i + step + n) % n))) break;
      light(i);
    } else if (e.key === 'ArrowRight') {
      if (active >= 0 && (items[active] as Row).sub) show(active, true);
    } else if (e.key === 'ArrowLeft') onback?.();
    else if (e.key === 'Escape') (onback ?? onclose)();
    else if (e.key === 'Enter' || e.key === ' ') {
      if (active >= 0) pick(active, true);
    } else {
      const i = items.findIndex((it, k) => usable(k) && (it as Row).key?.toLowerCase() === e.key.toLowerCase());
      if (i >= 0) (light(i), pick(i, true));
    }
  }
</script>

<svelte:window onkeydowncapture={onkeydown} />

{#snippet menu()}
  <div
    class="menupopup" class:gone class:soft role="menu" tabindex="-1" bind:this={el}
    style:left="{at.x}px" style:top="{at.y}px" style:min-width="{width}px" style:max-height={soft ? `calc(100vh - ${at.y}px)` : undefined}
    onpointerenter={onenter} onpointerleave={() => open < 0 && top() && (light(-1), clearTimeout(timer))}
    oncontextmenu={(e) => e.target === el && (items[0] as Row).disabled && (items[0] as Row).menu?.(e)}
  >
    {#each items as item, i (i)}
      {#if item === 'sep' || 'line' in item}
        <div class="sep" role="separator" oncontextmenu={item === 'sep' ? undefined : item.menu} {@attach item !== 'sep' && item.grip?.(() => {})}></div>
      {:else if Array.isArray(item)}
        <div class="icons">
          {#each item as b (b.label)}
            <button role="menuitem" aria-label={b.label} title={b.label} disabled={b.disabled} onpointerenter={() => enter(-1)} onclick={() => (onclose(), b.run?.())}>
              <span class="icon" style:--i="url({b.icon})"></span>
            </button>
          {/each}
        </div>
      {:else}
        {@const [a, k, b] = parts(item.label, item.key)}
        <button
          role={item.radio !== undefined ? 'menuitemradio' : item.check !== undefined ? 'menuitemcheckbox' : 'menuitem'}
          aria-checked={item.radio ?? item.check} aria-haspopup={item.sub ? 'menu' : undefined}
          class:active={i === active || i === open} class:bold={item.bold} disabled={item.disabled}
          onpointermove={() => hovered !== i && enter((hovered = i))} onpointerleave={() => (hovered = -1)} onclick={(e) => pick(i, false, e)} onauxclick={(e) => e.button === 1 && pick(i, false, e)} oncontextmenu={item.menu}
          {@attach item.grip?.((of) => show(rowOf(of)))}
        >
          {#if item.check !== undefined}<span class="mark check" class:on={item.check}></span>
          {:else if item.radio !== undefined}<span class="mark radio" class:on={item.radio}></span>
          {:else if item.img && !broken[item.img]}<img class="mark" src={item.img} alt="" onerror={() => (broken[item.img!] = true)} />
          {:else if item.icon}<span class="mark icon" style:--i="url({item.icon})" style:color={item.color}></span>
          {:else if gutter}<span class="mark"></span>{/if}
          {#if item.label}<span class="label">{a}<u>{k}</u>{b}</span>{/if}
          {#if item.keys}<span class="keys">{item.keys}</span>{/if}
          {#if item.badge}<span class="badge">{item.badge}</span>{/if}
          {#if item.sub}<span class="arrow" style:--i="url({arrow})"></span>{/if}
        </button>
      {/if}
    {/each}
  </div>
  {#if open >= 0 && !gone}
    {#key held}
      <Self
        items={(items[open] as Row).sub!} row={openRow} keyed={byKey} {onclose} {soft} live={top}
        onback={() => (light(open), (held = -1))} onenter={() => (clearTimeout(timer), light(open))}
      />
    {/key}
  {/if}
{/snippet}

{#if row}{@render menu()}
{:else}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="sheet" popover="manual" tabindex="-1" bind:this={sheet}
    onmousedown={(e) => e.preventDefault()} oncontextmenu={(e) => e.preventDefault()}
    onpointerdown={(e) => e.target === sheet && (gone = true)} onpointerup={() => gone && onclose()} onpointermove={(e) => e.target === sheet && onmove?.(e)}
  >{@render menu()}</div>
{/if}

<style>
  .sheet {
    position: fixed; inset: 0; width: auto; height: auto; margin: 0; padding: 0; border: 0; overflow: hidden; outline: none;
    background: none; color: inherit;
  }
  .menupopup {
    position: absolute; display: flex; flex-direction: column; padding: 4px;
    background: var(--menu); color: var(--menu-text); border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
    border-radius: 6px; box-shadow: 0 0 4px rgb(0 0 0 / .2); font: 14.6667px var(--font); outline: none;
  }
  .gone { visibility: hidden; }
  button {
    display: flex; align-items: center; max-width: 42em; padding: 3.672px 7.3333px; border: 0; border-radius: 4px; background: none;
    color: inherit; font: inherit; line-height: 18px; text-align: start; white-space: nowrap;
  }
  .active:not(:disabled), .icons button:hover:not(:disabled) { background: var(--menu-hover); }
  button:disabled { color: color-mix(in srgb, currentColor 40%, transparent); }
  .bold { font-weight: 600; }
  .label { flex: 1; margin-right: 2px; overflow: hidden; text-overflow: ellipsis; }
  .keys { margin: 0 2px 0 7.3333px; color: color-mix(in srgb, currentColor 40%, transparent); }
  .badge { margin-left: 7.3333px; padding: 1.8333px 7.3333px; border: 1px solid var(--badge-border); border-radius: 8px; }
  .arrow { width: 1em; height: 1em; margin-left: .5em; background: currentColor; mask: var(--i) center / 1em no-repeat; }
  .icons { display: flex; }
  .icons button { flex: 1; justify-content: center; padding: 7px; }
  .icon { width: 16px; height: 16px; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .mark { flex: none; width: 16px; height: 16px; margin-right: .5em; box-sizing: border-box; }
  .check, .radio { border: 1px solid var(--check-border); border-radius: 4px; background: var(--check-bg); }
  .check.on { border-color: var(--accent); background: var(--accent); color: #fff; }
  .check.on::before { content: ''; display: block; width: 16px; height: 16px; margin: -1px; background: currentColor; clip-path: var(--tick); }
  :disabled .check.on { border-color: transparent; background: light-dark(#e0e0e2, #3c3c3e) border-box; color: light-dark(#fafafa, #8a8a8b); }
  .radio { border-radius: 50%; }
  .radio.on { border-color: var(--accent); background: radial-gradient(circle, var(--accent) 3.75px, transparent 4.25px) #fff; }
  .soft { padding: 8px 0; box-sizing: border-box; overflow: hidden auto; scrollbar-width: none; border-radius: 24px; background: var(--field-focus-bg); color: var(--field-focus-text); }
  .soft button { flex: none; min-height: 34px; margin: 0 8px; padding: 8px; border-radius: 16px; }
  .soft button:disabled { color: inherit; opacity: .5; pointer-events: none; }
  .soft :is(.active, :global([data-over])):not(:disabled) { background: color-mix(in srgb, currentColor 17%, transparent); }
  .soft .active:active:not(:disabled) { background: color-mix(in srgb, currentColor 30%, transparent); }
  .soft .label { margin-right: 0; }
  .soft .arrow { margin-left: 14.6667px; opacity: .6; }
  .sep { padding: 3.672px 0; }
  .soft .sep { padding: 4px 8px; }
  .sep::before { content: ''; display: block; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  u { text-underline-offset: 2px; }
</style>
