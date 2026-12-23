// Dragging in the bookmarks toolbar and its lists (browserPlacesViews.js PlacesToolbar, places-menupopup.js)
import { tick } from 'svelte';
import { grab, type Drag, type Held, type Point } from '../../system/drag-grab';
import { after, before, copyTo, end, isDir, move, within, type Item } from './folders.svelte';
import pin from './icons/drop-pin.svg?url';
import { iconOf, type Mark, type Spot, type Tab } from './session.svelte';

const THRESHOLD = 8; // gtk-dnd-drag-threshold
const HOVER = 350; // _overFolder.hoverTime

/** item: none for Other Bookmarks and for a row that is no bookmark. folder: where a drop on it goes then. */
type Grip = { item?: Item; folder: string; show: (on: boolean) => void };
const grips = new WeakMap<Element, Grip>();

/** Makes an element take drops and, with an item, draggable. show: opens and closes the folder's list. */
export const grip = (g: Grip) => (el: HTMLElement) => {
  grips.set(el, g);
  const down = (e: PointerEvent) => g.item && !e.button && press(e, el, g);
  el.addEventListener('pointerdown', down);
  return () => el.removeEventListener('pointerdown', down);
};

/** A link on a page, or the page's icon in the address bar: a drop makes a bookmark of it. */
export function liftLink(e: PointerEvent, tab: Tab): void {
  const el = (e.target as Element).closest<HTMLElement>('.panel a[href], .trust');
  if (!el) return;
  const page = el instanceof HTMLAnchorElement
    ? { url: el.href, title: el.innerText.split('\n').at(-1) || el.href, icon: iconOf(el.href) }
    : { url: tab.url, title: tab.title || tab.url, icon: tab.icon };
  press(e, el, { item: { ...page, folder: '', at: 0 }, folder: '', show: () => {} }); // in no folder yet
}
/** gIdentityHandler.onDragStart: the page's icon and address on white. */
function label({ icon, url }: Mark): HTMLElement {
  const box = document.createElement('div');
  box.style.cssText = `display: flex; gap: 5px; max-width: 550px; height: ${icon ? 26 : 24}px; padding: 5px; overflow: hidden; background: #fff; color: #000; font: 14px/16px "Noto Sans", sans-serif; white-space: nowrap`;
  if (icon) box.append(Object.assign(new Image(16, 16), { src: icon }));
  box.append(url);
  return box;
}

/** Waits until the pointer has gone far enough with the button down. */
export function pulled({ clientX: x, clientY: y, pointerId }: PointerEvent, start: (e: PointerEvent, from: Point) => void): void {
  const off = new AbortController();
  const on = { capture: true, signal: off.signal };
  const far = (e: PointerEvent) => {
    const [dx, dy] = [e.clientX - x, e.clientY - y];
    if (e.pointerId !== pointerId || (Math.abs(dx) <= THRESHOLD && Math.abs(dy) <= THRESHOLD)) return;
    off.abort();
    start(e, { x, y });
  };
  addEventListener('pointermove', far, on);
  addEventListener('pointerup', () => off.abort(), on);
  addEventListener('pointercancel', () => off.abort(), on);
}
const press = (down: PointerEvent, el: HTMLElement, g: Grip) => pulled(down, (e, from) => {
  const folder = isDir(g.item!) && el.matches('.mark');
  if (folder && e.clientY - from.y >= Math.abs((e.clientX - from.x) / 2)) return; // pulled down, a folder on the toolbar opens
  begin(e, from, el, g.item!);
  if (folder) g.show(false);
});

/** into: the folder it goes in. mark: where the pin or the line shows. */
type Target = { spot: Spot; into?: Element; mark?: { x: number; y: number } };

/** _getDropPoint of the toolbar */
function onToolbar(box: Element, el: Element | null, x: number): Target {
  const all = [...box.querySelectorAll('[data-at]')];
  const at = (n: number): Target => {
    const r = (all[n] ?? all.at(-1) ?? box.querySelector('.empty')!).getBoundingClientRect(); // the first one goes after the sentence
    const edge = all[n] ? r.left : r.right;
    return { spot: all[n] ? before(grips.get(all[n])!.item!) : end('toolbar'), mark: { x: edge, y: box.getBoundingClientRect().top } };
  };
  if (!el) return at(all.findIndex((i) => x <= Math.round(i.getBoundingClientRect().left)));
  const { item, folder } = grips.get(el)!;
  const { left, width } = el.getBoundingClientRect();
  const part = (x - left) / width;
  const n = all.indexOf(el); // -1 for Other Bookmarks: after it is the start, as in Firefox
  if (!item || isDir(item)) {
    if (part >= 0.25 && part < 0.75) return { spot: end(item ? item.id : folder), into: el };
    return at(part < 0.25 ? n : n + 1 === all.length ? -1 : n + 1);
  }
  return at(part < 0.5 ? n : n + 1 === all.length ? -1 : n + 1);
}

/** _getDropPoint of an open list */
function inList(box: Element, el: Element | null, y: number): Target {
  const item = el && grips.get(el)!.item;
  if (!item) return { spot: end([...box.children].map((c) => grips.get(c)).find(Boolean)!.folder) };
  const { top, height } = el.getBoundingClientRect();
  const part = (y - top) / height;
  if (isDir(item) && part >= 0.2 && part < 0.8) return { spot: end(item.id), into: el };
  const next = [...box.children].map((c) => c.getBoundingClientRect()).find((r) => y <= r.top + r.height / 2);
  const outer = box.getBoundingClientRect();
  return { spot: (isDir(item) ? part < 0.2 : part <= 0.5) ? before(item) : after(item), mark: { x: outer.left + 1, y: (next?.top ?? outer.bottom) - 1 } };
}

/** Drops on the toolbar and in its lists. raise: called when a list has opened, as it covers the picture. */
export function aim(item: Item, raise: () => void): Pick<Drag, 'over' | 'drop'> & { end: (dropped: boolean) => void } {
  let target: Target | null = null;
  let copy = false;
  let waiting: Element | undefined;
  let wait = 0;
  let leave = 0;
  let level = -1; // of the box under the pointer: 0 the toolbar, 1 a folder's list, 2 a list beside that one
  const opened: { el: Element; level: number; show: Grip['show'] }[] = []; // the lists this drag opened, each in the one before it
  const mark = document.createElement('div');
  mark.className = 'drop-mark';

  const close = (i: number) => i >= 0 && opened.splice(i).forEach((o) => o.show(false));
  const lit = (on: boolean) => waiting?.matches('.menupopup > *') && (waiting as HTMLElement).toggleAttribute('data-over', on);

  /** A folder opens once the pointer has been on it for a while. What it opened closes when the pointer is elsewhere. */
  function hover(into: Element | undefined): void {
    if (into !== waiting) {
      clearTimeout(wait);
      lit(false);
      waiting = into;
      lit(true);
      if (into && !opened.some((o) => o.el === into)) {
        const { show } = grips.get(into)!; // the folder's own, as a drop can move the rows before it opens
        wait = window.setTimeout(() => open(into, level, show), HOVER);
      }
    }
    close(opened.findIndex((o) => o.level === level && o.el !== into));
    const left = () => opened.findIndex((o) => o.level > level);
    if (left() >= 0) leave ||= window.setTimeout(() => ((leave = 0), close(left())), HOVER);
    else leave = (clearTimeout(leave), 0);
  }
  async function open(el: Element, at: number, show: Grip['show']): Promise<void> {
    show(true);
    opened.push({ el, level: at, show });
    await tick();
    raise();
  }

  function over({ x, y, ctrl }: Held): 'move' | 'copy' | null {
    const top = document.elementsFromPoint(x, y).find((i) => !i.matches('.sheet'));
    const box = top?.closest('.menupopup, .bookmarks .items');
    const list = !!box?.matches('.menupopup');
    let on = box ? top! : null;
    while (on && !grips.has(on)) on = on === box ? null : on.parentElement;
    level = !box || (list && !grips.has(box.firstElementChild!)) ? -1 : list ? 1 + [...box.parentElement!.children].indexOf(box) : 0;
    target = level < 0 ? null : list ? inList(box!, on, y) : onToolbar(box!, on, x);
    // canDrop: a folder is not dropped on itself, or on anything in it.
    const g = on && grips.get(on);
    const place = g?.item ? (isDir(g.item) ? g.item.id : g.item.folder) : (g?.folder ?? target?.spot.folder);
    if (target && isDir(item) && within(place!, item.id)) target = null;
    hover(target?.into);

    if (target?.mark) {
      const { x: mx, y: my } = target.mark;
      const { left, top: up } = box!.getBoundingClientRect();
      mark.style.cssText = `position: absolute; pointer-events: none; ${list
        ? `left: ${mx}px; top: ${my}px; width: calc(4em - 5px); height: 2px; font-size: 14.6667px; background: var(--accent)`
        : `left: ${Math.round(mx - left + 4) - 8}px; top: ${my - up}px; width: 8px; height: 18px; background: url("${pin}")`}`;
      (list ? box!.parentElement! : box!).append(mark);
    } else mark.remove();
    copy = ctrl;
    return target && (copy ? 'copy' : 'move');
  }

  return {
    over,
    drop: () => (copy || !item.folder ? copyTo : move)(item, target!.spot),
    end: (dropped) => {
      mark.remove();
      lit(false);
      clearTimeout(leave);
      if (dropped) return; // a folder that got something still opens
      clearTimeout(wait);
      setTimeout(() => close(0), HOVER);
    },
  };
}
/** Puts the picture over a list that has just opened, and asks again what is under the pointer. */
export function raised(image: HTMLElement | undefined, held: ReturnType<typeof grab>): void {
  if (!image?.isConnected) return;
  image.hidePopover();
  image.showPopover();
  held?.refresh();
}

function begin(e: PointerEvent, from: Point, el: HTMLElement, item: Item): void {
  let image: HTMLElement;
  const held = grab(e, {
    from,
    ...aim(item, () => raised(image, held)),
    picture: () => {
      const r = el.getBoundingClientRect();
      const { color, font, background } = getComputedStyle(el);
      const icon = el.matches('.trust');
      image = document.createElement('div');
      image.className = `dnd-picture ${icon ? '' : el.parentElement!.className}`; // its styles know a row by the list around it
      image.popover = 'manual';
      image.ariaHidden = 'true';
      const node = icon ? label(item as Mark) : (el.cloneNode(true) as HTMLElement);
      image.style.cssText = `display: block; position: fixed; inset: auto; width: ${icon ? 'max-content' : `${r.width}px`}; height: ${icon ? 'auto' : `${r.height}px`}; margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none; overflow: visible; background: none; opacity: .65; color: ${color}; font: ${font}`; // DRAG_TRANSLUCENCY
      if (!icon) node.style.cssText = `width: 100%; max-width: none; margin: 0; background: ${background}`;
      if (el.closest('.site')) image.classList.add('active'); // drawn as it is under the pointer, with its pin
      image.append(node);
      (el.closest('.newtab') ?? el.closest('.ff')!).append(image); // New Tab has colours of its own
      image.showPopover();
      return { image, hotspot: icon ? { x: 16, y: 16 } : { x: from.x - r.left, y: from.y - r.top } };
    },
  });
}
