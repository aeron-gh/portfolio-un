// Mutter's drag grab (meta-dnd.c, meta-dnd-actor.c). While the button is down, the pointer and the keys go to the drag.
import { openLayer } from './layers.svelte';

/** DRAG_FAILED_DURATION and CLUTTER_EASE_OUT_CUBIC: a drop that did nothing slides back and fades. */
const FAILED = 500;
const EASE_OUT_CUBIC = 'cubic-bezier(0.33, 1, 0.68, 1)';

const style = document.createElement('style');
// While dragging, the cursor is Mutter's: move, copy, or no-drop where a drop would do nothing.
style.textContent = ':root[data-dnd], :root[data-dnd] * { cursor: var(--dnd-cursor) !important; } .dnd-picture { position: fixed; z-index: 2147483000; pointer-events: none; margin: 0; }';

export type Point = { x: number; y: number };
export type Held = Point & { shift: boolean; ctrl: boolean };
export type Drag = {
  /** Where the press was, where a drop that does nothing slides back to. */
  from: Point;
  /** The picture, already on the page, and the point of it that stays under the pointer. */
  picture: () => { image: HTMLElement; hotspot: Point };
  /** What a drop here would do, which the cursor shows. null: nothing. */
  over: (at: Held) => 'move' | 'copy' | null;
  drop: () => void;
  /** Before the drop, or without one. released: the button was let go, and the drag not cancelled. */
  end?: (dropped: boolean, released: boolean) => void;
};

let active = false;
const stop = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

/** Starts a drag, if the button is still down. `refresh` asks again when what is under the pointer has changed. */
export function grab(e: PointerEvent, drag: Drag): { refresh: () => void } | null {
  if (active || !(e.buttons & 1)) return null;
  try {
    document.body.setPointerCapture(e.pointerId); // the drag has the pointer: nothing under it reacts to hovering
  } catch {
    return null;
  }
  active = true;
  if (!style.isConnected) document.head.append(style);
  const { image, hotspot } = drag.picture();
  const layer = openLayer();
  document.documentElement.dataset.dnd = '';
  const at: Held = { x: e.clientX, y: e.clientY, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
  let action: 'move' | 'copy' | null = null;

  function refresh() {
    if (!active) return;
    action = drag.over({ ...at });
    document.documentElement.style.setProperty('--dnd-cursor', action ?? 'no-drop');
  }
  function place() {
    image.style.left = `${at.x - hotspot.x}px`;
    image.style.top = `${at.y - hotspot.y}px`;
  }

  const onmove = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId) return;
    stop(m);
    Object.assign(at, { x: m.clientX, y: m.clientY, shift: m.shiftKey, ctrl: m.ctrlKey || m.metaKey });
    place();
    refresh();
  };
  const onup = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId) return;
    stop(m);
    refresh();
    const dropped = action !== null;
    end(dropped, true);
    if (dropped) drag.drop();
  };
  // drag_grab_key: every key goes to the drag. Escape cancels it; Shift and Ctrl change what it would do.
  const onkey = (k: KeyboardEvent) => {
    stop(k);
    if (k.type === 'keydown' && k.key === 'Escape') return end(false);
    Object.assign(at, { shift: k.shiftKey, ctrl: k.ctrlKey || k.metaKey });
    refresh();
  };
  const cancel = () => end(false);
  const listeners: [string, (ev: never) => void][] = [
    ['pointermove', onmove], ['pointerup', onup], ['pointercancel', cancel], ['keydown', onkey], ['keyup', onkey], ['wheel', stop],
  ];
  for (const [type, fn] of listeners) addEventListener(type, fn as EventListener, { capture: true, passive: false });
  // The browser window losing the focus ends the drag. (Not captured: an element inside losing it must not.)
  addEventListener('blur', cancel);

  /** released: the button is up. If not (Escape, a lost focus), the release still to come is no click either. */
  function end(dropped: boolean, released = false) {
    if (!active) return;
    active = false;
    for (const [type, fn] of listeners) removeEventListener(type, fn as EventListener, { capture: true });
    removeEventListener('blur', cancel);
    layer.close();
    delete document.documentElement.dataset.dnd;
    document.documentElement.style.removeProperty('--dnd-cursor');
    try {
      document.body.releasePointerCapture(e.pointerId);
    } catch {
      // already released
    }
    // The release is not a click on what is under it.
    const swallow = (c: Event) => stop(c);
    const unswallow = () => setTimeout(() => removeEventListener('click', swallow, { capture: true }));
    addEventListener('click', swallow, { capture: true, once: true });
    if (released) unswallow();
    else addEventListener('pointerup', unswallow, { capture: true, once: true });
    drag.end?.(dropped, released);
    if (dropped || matchMedia('(prefers-reduced-motion: reduce)').matches) return image.remove();
    const back = { left: `${drag.from.x - hotspot.x}px`, top: `${drag.from.y - hotspot.y}px`, opacity: 0 };
    image.animate([{ left: image.style.left, top: image.style.top, opacity: getComputedStyle(image).opacity }, back], { duration: FAILED, easing: EASE_OUT_CUBIC, fill: 'forwards' }).finished.finally(() => image.remove());
  }

  place();
  refresh();
  return { refresh };
}
