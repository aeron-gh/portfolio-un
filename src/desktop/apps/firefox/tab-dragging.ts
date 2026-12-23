// A tab dragged along the strip, onto the bookmarks toolbar, to another window or out of its own (tabbrowser/drag-and-drop.mjs)
import { flushSync } from 'svelte';
import { grab, type Point } from '../../system/drag-grab';
import { close } from '../../wm/wm.svelte';
import { aim, liftLink, pulled, raised } from './dragging';
import pinTab from './icons/pin-tab.svg?url';
import tabPin from './icons/tab-pin.svg?url';
import { paint, tint, type Color } from './group-colors';
import { adopt, adoptGroup, browsers, detach, newGroup, nextColor, pin, pins, place, tabsOf, toEnd, type Browser, type Group, type Tab } from './session.svelte';
import { labelFor } from './url';

const OVER = 0.8; // browser.tabs.dragDrop.moveOverThresholdPercent
const GAP = 22 / 3; // --space-small
const DOCK = 64; // two --size-item-large
const ROOM = DOCK + 2 * GAP;
const HOLD = 240; // browser.tabs.dragDrop.createGroup.delayMS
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

/** A group's name under the pointer. */
function tag(el: HTMLElement): HTMLElement {
  const image = el.cloneNode(true) as HTMLElement;
  image.popover = 'manual';
  image.ariaHidden = 'true';
  image.inert = true;
  delete image.dataset.group;
  image.style.cssText += '; position: fixed; inset: auto; margin: 0; padding: 0; border: 0; background: none; overflow: visible; opacity: .49; filter: brightness(.8) contrast(1.4)'; // measured in both themes
  return image;
}

/** Every press in the window: a tab, a group's name, a link or the page's icon may be dragged. ask: names a new group. */
export function lift(e: PointerEvent, b: Browser, ask: (g: Group) => void): void {
  const target = e.target as Element;
  const el = target.closest<HTMLElement>('.tab, .strip [data-group]');
  if (e.button || target.closest('.tab .close')) return;
  if (el) pulled(e, (now, from) => dragTab(now, from, el, b, ask));
  else liftLink(e, b.tabs.find((t) => t.id === b.active)!);
}

function dragTab(e: PointerEvent, from: Point, el: HTMLElement, b: Browser, ask: (g: Group) => void): void {
  const lane = el.parentElement!; // the pinned tabs, or the others
  const strip = lane.parentElement!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tab = b.tabs.find((t) => t.id === +el.dataset.tab!);
  const group = tab ? undefined : b.tabs.find((t) => t.group?.id === +el.dataset.group!)!.group!;
  const mine = group ? tabsOf(b, group) : [];
  const unfold = !!group && !group.folded; // a group folds while its name is dragged
  const cells = () => [...lane.querySelectorAll<HTMLElement>('.tab, [data-group]')];
  if (group) {
    const seen = new Map(cells().map((c) => [c, c.getBoundingClientRect().left]));
    seen.forEach((_, c) => (c.style.transition = 'none'));
    flushSync(() => (group.folded = true));
    el.style.margin = '0 -6px 0 6px'; // a name in the hand stands a bit apart
    // The tab in front and its counter are hidden too (isTabVisibleInGroup)
    for (let c = el.nextElementSibling as HTMLElement; c.matches('.tab.line, .count') && (c.matches('.count') || mine.some((t) => t.id === +c.dataset.tab!)); c = c.nextElementSibling as HTMLElement) c.style.display = 'none';
    seen.forEach((was, c) => {
      const now = c.getBoundingClientRect().left;
      if (!still && was !== now) c.animate([{ transform: `translateX(${was - now}px)` }, { transform: 'none' }], 100);
    });
  }
  /** The tab or the group a cell stands for. */
  const of = (c: HTMLElement): Tab | Group => {
    const t = b.tabs.find((t) => (c.dataset.tab ? t.id === +c.dataset.tab : t.group?.id === +c.dataset.group!))!;
    return c.dataset.tab ? t : t.group!;
  };
  const all = cells().filter((c) => c === el || (!c.matches('.folded') && !mine.some((t) => t.id === +c.dataset.tab!)));
  const boxes = all.map((c) => c.getBoundingClientRect());
  const { left, right, width } = el.getBoundingClientRect();
  const box = strip.getBoundingClientRect();
  const edge = Math.min(strip.querySelector('.others')!.lastElementChild!.getBoundingClientRect().left, box.right); // of the + button
  const me = all.indexOf(el);
  let to = me; // before which cell it goes, as they were at the start
  let last = from.x;
  let goal: { by: Tab | Group; before: boolean; make?: boolean; into?: Group } | null = null; // what a drop does
  let timer: ReturnType<typeof setTimeout> | undefined;
  const color = nextColor();
  let dock: HTMLElement | undefined; // #pinned-drop-indicator, while no tab is pinned
  let docked = false; // a drop pins the tab
  let ride: Animation | undefined;
  let wait: ReturnType<typeof setTimeout> | undefined;

  /** The box that pins opens before the tabs. They make room, and the dragged one stays where it is. */
  function open(): void {
    dock = document.createElement('span');
    dock.className = 'pin-dock';
    dock.style.cssText = `flex: none; align-self: center; box-sizing: border-box; width: ${DOCK}px; height: 32px; margin: 0 ${GAP}px; padding: 8px ${GAP}px; border-radius: 8px; `
      + 'color: var(--accent); background: color-mix(in srgb, currentColor 12%, transparent); outline: 1px solid; overflow: hidden';
    const mark = document.createElement('span');
    mark.style.cssText = `display: block; width: 16px; height: 16px; background: currentColor; mask: url("${pinTab}")`;
    dock.append(mark);
    strip.prepend(dock);
    docked = true;
    el.style.left = `${-ROOM}px`;
    if (still) return;
    const grow = { duration: 250, easing: 'ease-in-out' };
    dock.animate([{ width: 0, padding: `8px 0 8px ${GAP}px` }, {}], grow);
    ride = el.animate([{ left: `${-2 * GAP}px` }, {}], grow);
  }

  /** How far a cell moves aside when the dragged one goes to a place. */
  const shift = (i: number, to: number) => (i < me && i >= to ? width : i > me && i < to ? -width : 0);
  /** The line under the dragged tab: a group's, or none. */
  function join(c?: Color): void {
    if (!tab) return;
    el.dataset.join = c ? 'yes' : '';
    el.style.setProperty('--g', c ? paint(c) : '');
  }
  function unlit(): void {
    clearTimeout(timer);
    all.forEach((c) => delete c.dataset.aim);
  }
  /** _animateTabMove */
  function slide(x: number): void {
    if (x === last) return;
    const forward = x > last;
    last = x;
    clearTimeout(timer);
    clearTimeout(wait);
    const moved = dock ? ROOM : 0;
    const by = Math.min(Math.max(x - from.x, box.left - left), edge + moved - 1 - right);
    el.style.transform = `translateX(${by}px)`;
    // _checkWithinPinnedContainerBounds
    if (dock) dock.style.outlineStyle = (docked = left + by <= box.left + ROOM - GAP) ? 'solid' : 'dashed';
    else if (tab && !pins(b) && left + by <= box.left + 20) wait = setTimeout(open, 500); // pinInteractionCue.delayMS
    const at = (i: number, to: number) => boxes[i].left + moved + shift(i, to);
    /** How much of the smaller one of the two is covered (greatestOverlap). */
    const cover = (i: number, to: number) => {
      const [a, z] = [left + by, at(i, to)];
      return Math.min(1, Math.max(0, a < z ? a + width - z : z + boxes[i].width - a) / Math.min(width, boxes[i].width));
    };
    const front = (forward ? right : left) + by;
    let i = all.findIndex((_, i) => i !== me && front >= at(i, to) && front <= at(i, to) + boxes[i].width);
    let next = i;
    if (i < 0) {
      next = to; // over no cell: it stays by the one at its place
      i = Math.min(to, all.length - (me === all.length - 1 ? 2 : 1));
      if (i < 0 || i === me) return;
    }
    const over = cover(i, to) > OVER;
    if (forward && over) next++;
    else if (!forward && !over) next = Math.min(next + 1, to);
    const covered = cover(i, next);
    const before = left + by < at(i, next);
    const thing = of(all[i]);
    const name = 'folded' in thing;
    const its = name ? thing : thing.group;
    const held = goal;
    goal = { by: thing, before };
    if (group) {
      if (its && (!its.folded || tabsOf(b, its).some((t) => t.id === b.active))) {
        // Never into another group: before its name, or behind its last tab
        goal = { by: its, before: name };
        next = name ? i : all.findLastIndex((c) => c !== el && [of(c), (of(c) as Tab).group].includes(its)) + 1;
      }
    } else if (!tab!.pinned && covered > 1 - OVER && (name ? thing.folded : !its)) {
      if (all[i].dataset.aim === undefined) unlit();
      else goal = { ...held!, before }; // it stays lit while the tab moves on it
      timer = setTimeout(() => {
        goal = { by: thing, before, make: !name, into: name ? thing : undefined };
        all[i].dataset.aim = '';
        all[i].style.cssText += tint(name ? thing.color : color);
        join();
      }, HOLD);
    } else {
      unlit();
      if (its && !name && !before && covered < 1 - OVER && thing === tabsOf(b, its).findLast((t) => t !== tab)) goal = { by: its, before };
      else if (name) goal = before || thing.folded ? goal : { by: tabsOf(b, thing).find((t) => t !== tab) ?? thing, before: true };
      join('folded' in goal.by ? undefined : goal.by.group?.color);
    }
    to = next;
    all.forEach((c, i) => i !== me && (c.style.transform = shift(i, to) ? `translateX(${shift(i, to)}px)` : ''));
  }
  const looks = all.map((c) => c.style.cssText);
  function reset(): void {
    unlit();
    clearTimeout(wait);
    ride?.cancel();
    dock?.remove();
    lane.style.overflow = '';
    delete el.dataset.join;
    all.forEach((c, i) => (c.style.cssText = looks[i]));
    el.style.margin = '';
  }

  const { url, title, icon } = tab ?? { url: '', title: '', icon: '' };
  const win = el.closest<HTMLElement>('.window')!;
  let image: HTMLElement;
  let inStrip = false;
  let away = false; // far enough from the strip for a window of its own
  let other: { to: Browser; at: number } | null = null; // a place in another window's strip
  const spike = document.createElement('span'); // .tab-drop-indicator
  spike.className = 'tab-pin';

  /** _getDropIndex and the mark in a strip the tab is not from. Its tabs make no room. */
  function visiting(tabs: HTMLElement | null | undefined, x: number): typeof other {
    const to = browsers[tabs?.closest<HTMLElement>('.window')!.dataset.win ?? ''];
    if (!tabs || !to) return spike.remove(), null;
    const boxes = [...tabs.querySelectorAll('.tab')].map((t) => t.getBoundingClientRect());
    const n = boxes.findIndex((r) => x < r.left + r.width / 2);
    const at = n < 0 ? boxes.length : n;
    const edge = (n < 0 ? boxes.at(-1)!.right : boxes[n].left) - tabs.parentElement!.getBoundingClientRect().left;
    spike.style.cssText = `position: absolute; z-index: 2; left: ${Math.round(edge) - 6}px; top: 0; width: 12px; height: 44px; pointer-events: none; background: url("${tabPin}") center no-repeat`;
    tabs.parentElement!.append(spike);
    return { to, at };
  }
  const bar = aim({ url, title: title || labelFor(url), icon, folder: '', at: 0 }, () => raised(image, held));
  const held = grab(e, {
    from,
    picture: () => {
      image = group ? tag(el) : thumbnail(el.closest('.ff')!.querySelector<HTMLElement>('.panel.shown .page')!);
      el.closest('.ff')!.append(image);
      image.showPopover();
      all.forEach((t) => (t.style.transition = still || t === el ? 'none' : `transform ${SLIDE.duration}ms ${SLIDE.easing}`));
      el.style.zIndex = '3';
      if (lane.scrollWidth <= lane.clientWidth) lane.style.overflow = 'visible'; // it may go over the other kind of tabs
      return { image, hotspot: group ? { x: -13, y: -16 } : { x: -20, y: -20 } }; // dragImageOffset, and the margins
    },
    over: (at) => {
      const { x, y } = at;
      const action = tab ? bar.over(at) : null;
      const under = document.elementFromPoint(x, y);
      inStrip = !!under && win.contains(under) && x >= box.left && x < box.right && y >= box.top && y < box.bottom + BELOW;
      if (inStrip) slide(x);
      else unlit();
      other = visiting(under && !win.contains(under) ? under.closest<HTMLElement>('.tabs') : null, x);
      const own = win.getBoundingClientRect();
      away = x <= own.left || x >= own.right || y <= own.top || y >= box.top + 1.5 * box.height;
      return inStrip || other ? 'move' : action;
    },
    end: (dropped, released) => {
      spike.remove();
      bar.end(dropped);
      if (!inStrip || !dropped) reset();
      strip.querySelectorAll<HTMLElement>('.tab, .count').forEach((c) => (c.style.display = ''));
      if (unfold) group.folded = false;
      if (released && !dropped && away && b.tabs.length > (mine.length || 1)) detach(b, tab ?? mine[0], group);
    },
    drop: () => {
      if (other) return tab ? adopt(b, tab, other.to, other.at, () => close(win.dataset.win!)) : adoptGroup(b, group!, other.to, other.at, () => close(win.dataset.win!));
      if (!inStrip) return bar.drop();
      const seen = new Map(all.map((t) => [t, t.getBoundingClientRect().left]));
      const { by, before, make, into } = goal ?? {};
      const onPins = last < (strip.querySelector('.pins')?.getBoundingClientRect().right ?? 0);
      reset();
      if (tab && (docked || !!tab.pinned !== onPins)) return pin(b, tab);
      if (make) {
        const g = newGroup(b, by as Tab, false);
        place(b, tab!, by!, before!);
        return ask(g);
      }
      if (into) return void (tab!.group !== into && toEnd(b, tab!, into));
      if (!by) return;
      flushSync(() => place(b, tab ?? group!, by, before!));
      // Each one glides from where it was seen to its new place.
      if (!still && tab) seen.forEach((x, t) => t.isConnected && t.animate([{ transform: `translateX(${x - t.getBoundingClientRect().left}px)` }, { transform: 'none' }], SLIDE));
    },
  });
}
