<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import Scrollbar from '../apps/adw/Scrollbar.svelte';
  import { icon } from './panel-icons';
  import { openLayer, type Layer } from '../system/layers.svelte';
  import { nextIndex, type MenuItem } from './menu';
  let layer: Layer | undefined;

  let { items, anchor, side = 'bottom', label, title, app = false, picture, maxHeight, onactivate, onclose }: {
    items: MenuItem[];
    anchor: DOMRect;
    side?: 'bottom' | 'right' | 'top' | 'left';
    label: string;
    /** A small name over the items: the login screen's menus have one. */
    title?: string;
    /** GNOME's .app-menu (dock menus): narrower, small name header. */
    app?: boolean;
    /** Draws an item inside the fold. seen: it has been unfolded. */
    picture?: Snippet<[id: string, seen: boolean]>;
    /** When the menu would be higher, the fold scrolls. */
    maxHeight?: number;
    onactivate: (id: string) => void;
    onclose: () => void;
  } = $props();

  const GAP = 6; // boxpointer -arrow-rise: the arrow itself is invisible
  const ORNAMENT: Record<string, string> = {
    check: 'ornament-check-symbolic',
    dot: 'ornament-dot-checked-symbolic',
    'no-dot': 'ornament-dot-unchecked-symbolic',
  };
  let box = $state<HTMLElement>();
  let active = $state(-1);
  let open = $state(false);
  let seen = $state(false);
  let atOnce = $state(false);
  let width = $state<number>(); // it stays as wide as its pictures made it, also when they are closed
  let folded = $state<HTMLElement>();
  const outer = $derived(items.filter((i) => !i.inside));
  const unfolded = $derived(open && items.some((i) => i.kind === 'item' && i.fold && !i.disabled));
  const shown = $derived(unfolded ? items : outer);
  let pos = $state({ x: -9999, y: -9999 });
  const opener = document.activeElement as HTMLElement | null;
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi); // too high for the screen: over the top bar

  function place() {
    const w = box!.offsetWidth;
    const h = box!.offsetHeight;
    // boxpointer.js floors the position.
    pos =
      side === 'right' || side === 'left'
        ? { x: side === 'right' ? anchor.right + GAP : anchor.left - w - GAP, y: Math.floor(clamp(anchor.top + anchor.height / 2 - h / 2, 32 + GAP, innerHeight - h - GAP)) }
        : {
            x: Math.floor(clamp(anchor.left + anchor.width / 2 - w / 2, GAP, innerWidth - w - GAP)),
            y: side === 'top' ? anchor.top - h - GAP : anchor.bottom + GAP,
          };
  }

  onMount(() => {
    layer = openLayer();
    place();
    if (picture) width = box!.offsetWidth;
    const sizes = new ResizeObserver(place); // unfolding makes it higher
    sizes.observe(box!);
    box!.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!box?.contains(t) && !t.closest?.('[data-panel-button][aria-expanded="true"]')) onclose(); // that button closes it itself
    };
    // Added at once: the opening click is already over, and Chromium can run the next click before a timer.
    addEventListener('pointerdown', away, true);
    return () => {
      layer?.close();
      sizes.disconnect();
      removeEventListener('pointerdown', away, true);
      if (opener?.isConnected) opener.focus();
    };
  });

  function unfold(to: boolean) {
    const at = shown[active];
    open = to;
    atOnce = !!maxHeight && !!folded && box!.offsetHeight + (to ? folded.scrollHeight : 0) >= maxHeight; // no animation with a scrollbar
    if (to) seen = true;
    if (at?.inside) active = shown.findIndex((i) => i.kind === 'item' && i.fold);
  }

  /** stay: Space turns a switch without closing the menu (PopupSwitchMenuItem). */
  function choose(item: MenuItem, stay = false) {
    if (item.kind !== 'item' || item.disabled) return;
    if (item.fold) return unfold(!unfolded);
    // Activate first: closing tears down the caller's {#if} block, and with it any value the action reads.
    onactivate(item.id);
    if (!stay || item.on === undefined) onclose();
  }

  function onkey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; // a shortcut
    const at = shown[active];
    if (e.key === 'Escape') onclose();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') active = nextIndex(shown, active, e.key === 'ArrowDown' ? 1 : -1);
    else if ((e.key === 'Enter' || e.key === ' ') && active >= 0) choose(shown[active], e.key === ' ');
    else if (e.key === 'ArrowRight' && at?.kind === 'item' && at.fold) {
      unfold(true);
      active = nextIndex(shown, active, 1);
    } else if (e.key === 'ArrowLeft' && unfolded && at?.kind === 'item' && (at.fold || at.inside)) unfold(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

{#snippet row(item: MenuItem)}
  {#if item.kind === 'separator'}
    <div class="separator" class:labelled={!!item.label} class:inside={item.inside} role="separator">
      {#if item.label}<span class="sep-label">{item.label}</span>{/if}<span class="line"></span>
    </div>
  {:else}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div
      class="item"
      class:active={item === shown[active] && !item.disabled}
      class:ornamented={item.ornament === 'check' || item.ornament === 'none'}
      class:open={item.fold && unfolded}
      class:inside={item.inside}
      role={item.on === undefined ? 'menuitem' : 'menuitemcheckbox'}
      aria-checked={item.on}
      tabindex="-1"
      aria-disabled={item.disabled || undefined}
      aria-expanded={item.fold ? unfolded : undefined}
      aria-label={item.inside ? item.label : undefined}
      data-id={item.id}
      onclick={() => choose(item)}
      onpointerenter={() => (active = item.disabled ? -1 : shown.indexOf(item))}
    >
      {#if item.ornament}
        <span class="ornament">{#if ORNAMENT[item.ornament]}<span class="sym" style:--icon={`url(${icon(ORNAMENT[item.ornament])})`}></span>{/if}</span>
      {/if}
      {#if item.inside && picture}{@render picture(item.id, seen)}{:else}<span class="label">{item.label}</span>{/if}
      {#if item.hint}<span class="hint">{item.hint}</span>{/if}
      {#if item.on !== undefined}<span class="toggle" class:on={item.on}></span>{/if}
      {#if item.fold && !item.disabled}<span class="sym arrow" style:--icon={`url(${icon('pan-end-symbolic')})`}></span>{/if}
    </div>
  {/if}
{/snippet}

<div
  bind:this={box}
  class="popup-menu"
  class:app-menu={app}
  class:auth-menu={title}
  class:right={side === 'right'}
  class:left={side === 'left'}
  class:top={side === 'top'}
  role="menu"
  aria-label={label}
  tabindex="-1"
  style="--x: {pos.x}px; --y: {pos.y}px"
  style:max-height={maxHeight && `${maxHeight}px`}
  style:min-width={width && `${width}px`}
  onkeydown={onkey}
>
  {#if title}<p class="title">{title}</p>{/if}
  {#each outer as item, i (i)}
    {@render row(item)}
    {#if item.kind === 'item' && item.fold}
      <div class="fold" class:open={unfolded} class:at-once={atOnce}>
        <div class="folded" bind:this={folded}>
          {#each items.filter((s) => s.inside) as sub (sub.kind === 'item' ? sub.id : sub.kind)}{@render row(sub)}{/each}
        </div>
        {#if unfolded}<div class="bar"><Scrollbar target={folded} shell /></div>{/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  /* .popup-menu-content and .popup-menu-item in the compiled Yaru shell CSS. */
  .popup-menu {
    position: fixed; left: 0; top: 0; z-index: 300; min-width: 15em; padding: 6px; translate: var(--x) var(--y);
    border-radius: var(--pop-radius); border: 1px solid var(--pop-border);
    background: var(--pop-bg); color: var(--pop-fg); box-shadow: var(--pop-shadow);
    transform-origin: 50% 0; animation: popup-in 150ms var(--ease) both; outline: none;
  }
  /* 15em is the boxpointer's width with its 6px arrow strip, so a side-arrow menu is 6px narrower. */
  .popup-menu.right { min-width: calc(15em - 6px); transform-origin: 0 50%; animation-name: popup-in-right; }
  .app-menu { max-width: 27.25em; }
  /* .login-dialog-auth-menu-button-popup-menu-box and -title. */
  .auth-menu { padding: 18px; }
  .title { margin: 0; padding: 6px 12px 12px; font-size: .909em; font-weight: bold; color: #8c8c8c; }
  .item { display: flex; align-items: center; gap: 6px; padding: 9px 12px; border-radius: 12px; }
  .item.ornamented { padding-left: 6px; } /* popupMenu.js: CHECK and NONE ornaments */
  .item.active { background: color-mix(in srgb, var(--pop-fg) 10%, transparent); }
  .item[aria-disabled='true'] { color: color-mix(in srgb, var(--pop-fg) 60%, transparent); }
  :global(:root[data-style='dark']) .item[aria-disabled='true'] { color: color-mix(in srgb, var(--pop-fg) 50%, transparent); }
  .ornament { width: 1.091em; flex: none; display: grid; place-items: center; }
  .ornament .sym { width: 1.091em; height: 1.091em; }
  /* PopupSubMenuMenuItem: 250ms ease-out-expo, the arrow turning a quarter. */
  .item.open { border-radius: 12px 12px 0 0; }
  .item.open:not(.active) { background: #e0e0e0; }
  :global(:root[data-style='dark']) .item.open:not(.active) { background: #535359; }
  .arrow { width: 1.091em; height: 1.091em; margin-left: auto; transform-origin: 50% 60%; transition: rotate 250ms cubic-bezier(.16, 1, .3, 1); }
  .item.open .arrow { rotate: 90deg; }
  .popup-menu.app-menu { display: flex; flex-direction: column; }
  .app-menu > :global(*) { flex: none; }
  .app-menu > .fold { flex: 0 1 auto; }
  .fold { position: relative; display: grid; grid-template-rows: 0fr; min-height: 0; overflow: hidden; visibility: hidden; transition: grid-template-rows 250ms cubic-bezier(.16, 1, .3, 1), visibility 250ms; }
  .fold.open { grid-template-rows: 1fr; visibility: visible; }
  .fold.at-once { transition: none; }
  .bar { position: absolute; inset: 1px 1px 7px auto; }
  .folded { min-height: 0; overflow-y: auto; scrollbar-width: none; padding: 0 1px; border-radius: 0 0 13px 13px; background: #d4d4d4; }
  :global(:root[data-style='dark']) .folded { background: #56565c; }
  .fold.open .folded { padding-bottom: 1px; margin-bottom: 6px; border-top: 1px solid transparent; }
  /* .5em and 1em in whole pixels, as St has them. The menu is 15px wider than its widest picture. */
  .item.inside { position: relative; display: block; padding: 7px 14.5px; border-radius: 0; overflow: clip; }
  .item.inside:first-child { padding-top: 15px; }
  .item.inside:last-child { padding-bottom: 15px; border-radius: 0 0 12px 12px; }
  .item.inside.active { background: #c2c2c2; }
  :global(:root[data-style='dark']) .item.inside.active { background: #67676c; }
  .separator.inside { margin-right: 2.5em; }
  .hint { margin-left: auto; }
  /* .toggle-switch and its .handle. The shapes are Ubuntu's switch-on and switch-off images. */
  .toggle { flex: none; position: relative; width: 46px; height: 26px; margin-left: auto; border-radius: 999px; background: rgb(0 0 0 / .15); transition: background-color 100ms; }
  .toggle::before { content: ''; position: absolute; left: 3px; top: 3px; width: 20px; height: 20px; border-radius: 999px; background: #fff; box-shadow: 0 2px 4px rgb(0 0 0 / .2); transition: translate 100ms; }
  .toggle.on::before { translate: 20px 0; }
  .toggle:hover { background: rgb(0 0 0 / .2); }
  .toggle.on { background: var(--accent); }
  .toggle.on:hover { background: color-mix(in srgb, var(--accent), white 5%); }
  :global(:root[data-style='dark']) .toggle:not(.on) { background: rgb(255 255 255 / .15); }
  :global(:root[data-style='dark']) .toggle:not(.on):hover { background: rgb(255 255 255 / .2); }
  :global(:root[data-style='dark']) .toggle:not(.on)::before { background: #d7d7d8; }
  :global(:root[data-status-shapes]) .toggle::after { content: ''; position: absolute; box-sizing: border-box; top: 8px; left: 29px; width: 10px; height: 10px; border: 1px solid; border-radius: 50%; }
  :global(:root[data-status-shapes]) .toggle.on::after { left: 10px; width: 1px; border: 0; border-radius: 0; background: #fff; }
  .label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* An insensitive .popup-menu-item: its padding and its colour. */
  .separator { display: flex; align-items: center; gap: 6px; padding: 9px 12px; color: var(--menu-insensitive); }
  .line { flex: 1; height: 1px; background: color-mix(in srgb, var(--pop-fg) 15%, transparent); }
  .labelled .line { margin-bottom: 1px; } /* Clutter floors the centring: 7px down in the 16px row, not 7.5 */
  :global(:root[data-style='dark']) .line { background: rgb(255 255 255 / .1); }
  .app-menu .separator.labelled:first-child .sep-label { font-size: .818em; font-weight: 500; margin-right: 8px; }
  /* boxpointer.js: opacity 0 → 1, scale 0.96 → 1, sliding in from the arrow side, 150ms ease-out-quad. */
  .popup-menu.left { min-width: calc(15em - 6px); transform-origin: 100% 50%; animation-name: popup-in-left; }
  @keyframes popup-in { from { opacity: 0; scale: .96; translate: var(--x) calc(var(--y) - 6px); } }
  @keyframes popup-in-right { from { opacity: 0; scale: .96; translate: calc(var(--x) - 6px) var(--y); } }
  @keyframes popup-in-left { from { opacity: 0; scale: .96; translate: calc(var(--x) + 6px) var(--y); } }
  .popup-menu.top { transform-origin: 50% 100%; animation-name: popup-in-top; }
  @keyframes popup-in-top { from { opacity: 0; scale: .96; translate: var(--x) calc(var(--y) + 6px); } }
</style>
