// A tab dragged along the strip, onto the bookmarks toolbar, to another window or out of its own (tabbrowser/drag-and-drop.mjs)
import { flushSync } from 'svelte';
import { grab, type Point } from '../../system/drag-grab';
import { close } from '../../wm/wm.svelte';
import { aim, liftLink, pulled, raised } from './dragging';
import tabPin from './icons/tab-pin.svg?url';
import { adopt, browsers, detach, moveTab, type Browser } from './session.svelte';
import { labelFor } from './url';

const OVER = 0.8; // browser.tabs.dragDrop.moveOverThresholdPercent
const BELOW = 15; // #tabbrowser-tabs[movingtab]: the strip reaches lower during a drag
const SLIDE = { duration: 200, easing: 'cubic-bezier(.07, .95, 0, 1)' }; // --tab-dragover-transition
const [WIDTH, HEIGHT] = [160, 90];

/** The page, small, on white, in the box of a panel (.dragfeedback-tab). */
function thumbnail(page: HTMLElement): HTMLElement {
  const { width, height } = page.getBoundingClientRect();
  const image = document.createElement('div');
  image.className = 'dnd-picture';
  image.popover = 'manual';
  image.ariaHidden = 'true';
  image.inert = true;
  image.style.cssText = 'position: fixed; inset: auto; margin: 0; padding: 4px 0; border: 1px solid color-mix(in srgb, var(--menu-text) 24%, transparent); border-radius: 6px; box-shadow: 0 0 4px rgb(0 0 0 / .2); background: var(--menu); color: inherit; opacity: .65';
  const canvas = document.createElement('div');
  canvas.style.cssText = `width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: #fff`;
  const copy = page.cloneNode(true) as HTMLElement;
  // ponytail: no page may take a picture of another site, so the site is loaded once more, without its scripts
  copy.querySelectorAll('iframe').forEach((f) => f.setAttribute('sandbox', ''));
  copy.style.cssText = `width: ${width}px; height: ${height}px; transform: scale(${WIDTH / width}); transform-origin: 0 0`;
  canvas.append(copy);
  image.append(canvas);
  return image;
}

/** Every press in the window: a tab, a link or the page's icon may be dragged. */
export function lift(e: PointerEvent, b: Browser): void {
  const target = e.target as Element;
  const el = target.closest<HTMLElement>('.tab');
  if (e.button || target.closest('.tab .close')) return;
  if (el) pulled(e, (now, from) => dragTab(now, from, el, b));
  else liftLink(e, b.tabs.find((t) => t.id === b.active)!);
}

function dragTab(e: PointerEvent, from: Point, el: HTMLElement, b: Browser): void {
  const strip = el.parentElement!;
  const all = [...strip.querySelectorAll<HTMLElement>('.tab')];
  const lefts = all.map((t) => t.getBoundingClientRect().left);
  const { left, right, width } = el.getBoundingClientRect();
  const box = strip.getBoundingClientRect();
  const edge = Math.min(strip.lastElementChild!.getBoundingClientRect().left, box.right); // of the + button
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const me = all.indexOf(el);
  let place = me; // before which tab it goes, as they were at the start
  let last = from.x;

  /** How far a tab moves aside when the dragged one goes to a place. */
  const shift = (i: number, to: number) => (i < me && i >= to ? width : i > me && i < to ? -width : 0);
  function slide(x: number): void {
    if (x === last) return;
    const forward = x > last;
    last = x;
    const by = Math.min(Math.max(x - from.x, box.left - left), edge - 1 - right);
    el.style.transform = `translateX(${by}px)`;
    const at = (i: number) => lefts[i] + shift(i, place);
    const front = (forward ? right : left) + by;
    const under = all.findIndex((_, i) => i !== me && front >= at(i) && front <= at(i) + width);
    if (under < 0) return;
    const over = 1 - Math.abs(left + by - at(under)) / width > OVER;
    place = forward ? under + +over : over ? under : Math.min(under + 1, place);
    all.forEach((t, i) => i !== me && (t.style.transform = `translateX(${shift(i, place)}px)`));
  }
  const reset = () => all.forEach((t) => (t.style.cssText = ''));

  const tab = b.tabs[me];
  const { url, title, icon } = tab;
  const win = el.closest<HTMLElement>('.window')!;
  let image: HTMLElement;
  let inStrip = false;
  let away = false; // far enough from the strip for a window of its own
  let other: { to: Browser; at: number } | null = null; // a place in another window's strip
  const pin = document.createElement('span'); // .tab-drop-indicator
  pin.className = 'tab-pin';

  /** _getDropIndex and the pin of a strip the tab is not from. Its tabs make no room. */
  function visiting(tabs: HTMLElement | null | undefined, x: number): typeof other {
    const to = browsers[tabs?.closest<HTMLElement>('.window')!.dataset.win ?? ''];
    if (!tabs || !to) return pin.remove(), null;
    const boxes = [...tabs.querySelectorAll('.tab')].map((t) => t.getBoundingClientRect());
    const n = boxes.findIndex((r) => x < r.left + r.width / 2);
    const at = n < 0 ? boxes.length : n;
    const edge = (n < 0 ? boxes.at(-1)!.right : boxes[n].left) - tabs.parentElement!.getBoundingClientRect().left;
    pin.style.cssText = `position: absolute; z-index: 2; left: ${Math.round(edge) - 6}px; top: 0; width: 12px; height: 44px; pointer-events: none; background: url("${tabPin}") center no-repeat`;
    tabs.parentElement!.append(pin);
    return { to, at };
  }
  const bar = aim({ url, title: title || labelFor(url), icon, folder: '', at: 0 }, () => raised(image, held));
  const held = grab(e, {
    from,
    picture: () => {
      image = thumbnail(el.closest('.ff')!.querySelector<HTMLElement>('.panel.shown .page')!);
      el.closest('.ff')!.append(image);
      image.showPopover();
      all.forEach((t) => (t.style.transition = still || t === el ? '' : `transform ${SLIDE.duration}ms ${SLIDE.easing}`));
      el.style.zIndex = '3';
      return { image, hotspot: { x: -20, y: -20 } }; // dragImageOffset, and the panel's margin
    },
    over: (at) => {
      const { x, y } = at;
      const action = bar.over(at);
      const under = document.elementFromPoint(x, y);
      inStrip = !!under && win.contains(under) && x >= box.left && x < box.right && y >= box.top && y < box.bottom + BELOW;
      if (inStrip) slide(x);
      other = visiting(under && !win.contains(under) ? under.closest<HTMLElement>('.tabs') : null, x);
      const own = win.getBoundingClientRect();
      away = x <= own.left || x >= own.right || y <= own.top || y >= box.top + 1.5 * box.height;
      return inStrip || other ? 'move' : action;
    },
    end: (dropped, released) => {
      pin.remove();
      bar.end(dropped);
      if (!inStrip || !dropped) reset();
      if (released && !dropped && away && all.length > 1) detach(b, tab);
    },
    drop: () => {
      if (other) return adopt(b, tab, other.to, other.at, () => close(win.dataset.win!));
      if (!inStrip) return bar.drop();
      const seen = all.map((t) => t.getBoundingClientRect().left);
      reset();
      flushSync(() => moveTab(b, tab, place > me ? place - 1 : place));
      // Each one glides from where it was seen to its new place.
      if (!still) all.forEach((t, i) => t.animate([{ transform: `translateX(${seen[i] - t.getBoundingClientRect().left}px)` }, { transform: 'none' }], SLIDE));
    },
  });
}
