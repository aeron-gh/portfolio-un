<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { openLayer } from '../../system/layers.svelte';
  import './adw.css';

  // GtkPopover (GTK 4.22) in libadwaita 1.9 style, under its button with the arrow's tip at the button's centre.
  // It lives in the window layer: above its window, below the top bar and dock, and never clipped by the frame.
  let { anchor, point, onclose, label, menu = false, role = menu ? 'menu' : 'dialog', flush = false, arrow = true, offset = 0, align = 'center', above = false, side = false, refocus, children }: {
    anchor: HTMLElement;
    /** Point at this spot (a right-click) and not at the whole anchor. */
    point?: { x: number; y: number };
    onclose: () => void;
    label: string;
    /** popover.menu: no padding of its own; the menu box inside has 6px. */
    menu?: boolean;
    /** A menu-styled popover that holds no menu, such as a combo row's list, is a dialog. */
    role?: 'menu' | 'dialog';
    /** No padding: the content brings its own (EditorOpenPopover). */
    flush?: boolean;
    /** gtk_popover_set_has_arrow: context menus have none. */
    arrow?: boolean;
    /** Room between the button and a popover with no arrow. */
    offset?: number;
    /** halign start: the popover's left edge lines up with the button's (the arrow still points at its centre). */
    align?: 'center' | 'start';
    /** gtk_popover_set_position (GTK_POS_TOP): above the button, below it only when there is no room. */
    above?: boolean;
    /** GTK_POS_LEFT: to the left of the button, right of it when there is no room. */
    side?: boolean;
    /** Where Esc sends the focus; the button by default. */
    refocus?: () => void;
    children: Snippet;
  } = $props();

  const RADIUS = 15;
  const TAIL = 24; // gtkpopover.c TAIL_GAP_WIDTH; TAIL_HEIGHT is 12
  const layer = openLayer();
  let box = $state<HTMLElement>();
  let at = $state({ x: 0, y: 0, tip: 0, z: 0, turn: '' });
  const look = getComputedStyle(anchor); // the colours where it opens, so a dark Terminal's menus are dark too
  const tint = ['--adw-popover-bg', '--adw-popover-fg', '--accent', '--adw-accent', '--adw-link'].map((v) => [v, look.getPropertyValue(v)]).filter(([, c]) => c).map(([v, c]) => `${v}: ${c}`).join('; ');

  function portal(node: HTMLElement) {
    const full = document.fullscreenElement?.contains(anchor) ? document.fullscreenElement : null; // only it is drawn
    (full ?? anchor.closest('.window-layer') ?? document.body).appendChild(node);
    return { destroy: () => node.remove() };
  }

  function place() {
    const r = point ? new DOMRect(point.x, point.y, 0, 0) : anchor.getBoundingClientRect();
    const w = box!.offsetWidth;
    // Whole pixels, as GTK floors the anchor (compute_surface_pointing_to) and the positioner halves integers.
    const centre = Math.floor(r.left) + Math.floor(Math.ceil(r.width) / 2);
    const x = Math.max(0, Math.min(align === 'start' ? r.left : centre - Math.floor(w / 2), innerWidth - w));
    const tip = Math.max(RADIUS + TAIL / 2, Math.min(centre - x, w - RADIUS - TAIL / 2));
    // Over its window, or over the popover it was opened from, which is not inside the window any more.
    const win = anchor.closest<HTMLElement>('.popover, .window');
    const z = (win ? Number(getComputedStyle(win).zIndex) || 0 : 0) + 1;
    if (side) {
      const mid = Math.floor(r.top) + Math.floor(Math.ceil(r.height) / 2);
      const y = Math.max(0, Math.min(mid - Math.floor(box!.offsetHeight / 2), innerHeight - box!.offsetHeight));
      const right = r.left - w - 12 < 0 && r.right + w + 12 <= innerWidth;
      at = { x: right ? r.right : Math.max(0, r.left - w - 12), y, tip: mid - y, z, turn: right ? 'right' : 'left' };
      return;
    }
    // GDK_ANCHOR_FLIP_Y: with no room below the button, the popover opens above it, its arrow pointing down.
    const gap = arrow ? 12 : offset;
    const h = box!.offsetHeight + gap;
    const up = above ? r.top - h >= 0 || r.bottom + h > innerHeight : r.bottom + h > innerHeight && r.top - h >= 0;
    at = { x, y: up ? r.top - h : r.bottom + offset, tip, z, turn: up ? 'up' : '' };
  }

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    place();
    (box!.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled), input, button:not(:disabled, [tabindex="-1"])') ?? box!).focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box!.contains(t) || anchor.contains(t)) return;
      if (!layer.top() && (t as Element).closest?.('.popover')) return; // in one opened from this one: a child popover
      onclose();
    };
    addEventListener('pointerdown', away, true);
    // gdk_popup_present on each new size: a submenu that grows it is placed (and flipped) again.
    const resized = new ResizeObserver(place);
    resized.observe(box!);
    return () => {
      resized.disconnect();
      layer.close();
      removeEventListener('pointerdown', away, true);
      // gtk_popover_unmap: the keyboard goes back to where it was, unless something has taken it since.
      const now = document.activeElement;
      if (!now || now === document.body || box?.contains(now)) before?.focus({ preventScroll: true });
    };
  });

  // An open popover has the keyboard (a GTK grab): Esc closes it even when the focused widget inside has gone away.
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !layer.top()) return;
    e.preventDefault();
    e.stopPropagation();
    const button = anchor; // closing clears what the anchor is read from
    onclose();
    if (refocus) refocus();
    else button.focus();
  }
</script>

<svelte:window {onkeydown} />

<div use:portal class={['popover', at.turn]} style="left: {at.x}px; top: {at.y}px; z-index: {at.z}; --tip: {at.tip}px; {tint}">
  {#if arrow}<svg class="arrow" width="26" height="13" viewBox="0 0 26 13" aria-hidden="true"><path d="M.5 13 13 .5 25.5 13" /></svg>{/if}
  <div bind:this={box} class="contents" class:menu class:flush class:bare={!arrow} data-at-pointer={point ? '' : undefined} {role} aria-label={label} tabindex="-1">
    {@render children()}
  </div>
</div>

<style>
  /* popover > arrow, popover > contents (libadwaita 1.9): one outline around the box and its 24×12 arrow. */
  .popover { position: absolute; pointer-events: auto; color: var(--adw-popover-fg); }
  .contents {
    margin-top: 12px; padding: 8px; border-radius: 15px; outline: none;
    background: var(--adw-popover-bg); background-clip: padding-box; border: 1px solid rgb(0 0 0 / 14%);
    box-shadow: 0 1px 5px 1px rgb(0 0 0 / 9%), 0 2px 14px 3px rgb(0 0 0 / 5%);
  }
  .contents.menu { padding: 0; min-width: 122px; } /* GTK's 120px min-width leaves out the 1px borders */
  .contents.flush { padding: 0; }
  .contents.bare, .up .contents.bare { margin: 0; }
  /* The arrow sits on the box's top edge and covers that edge's line under its base. */
  .arrow { position: absolute; top: 0; left: calc(var(--tip) - 13px); z-index: 1; filter: drop-shadow(0 -1px 2px rgb(0 0 0 / 5%)); }
  .arrow path { fill: var(--adw-popover-bg); stroke: rgb(0 0 0 / 14%); stroke-width: 1; }
  .up { display: flex; flex-direction: column-reverse; }
  .up .contents { margin: 0 0 12px; }
  .up .arrow { top: auto; bottom: 0; rotate: 180deg; filter: drop-shadow(0 -1px 2px rgb(0 0 0 / 9%)); }
  .left .contents { margin: 0 12px 0 0; }
  .right .contents { margin: 0 0 0 12px; }
  .left .arrow, .right .arrow { top: calc(var(--tip) - 6.5px); left: auto; right: -6.5px; rotate: 90deg; }
  .right .arrow { left: -6.5px; right: auto; rotate: -90deg; }
</style>
