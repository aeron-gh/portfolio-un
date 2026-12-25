// Small pictures of windows, for the dock's menu and Alt+Tab.
import { appById } from '../apps/registry';
import type { Win } from '../wm/windows';

/** The shadow around a window, part of its picture (get_buffer_rect): left and right, top, bottom. */
const SHADOW = { gtk4: [25, 25, 25], firefox: [26, 23, 29], none: [0, 0, 0] };
type Shadow = keyof typeof SHADOW;
export const shadowOf = (w: Win): Shadow => (w.state === 'maximized' ? 'none' : appById(w.app).gtk3 ? 'firefox' : 'gtk4');

/** _getWindowPreviewSize, _createWindowClone: the window with its shadow, as big as fits, never enlarged. */
export function previewSize(w: number, h: number, shadow: Shadow, maxW = 250, maxH = 150): { w: number; h: number; scale: number; x: number; y: number } {
  const [x, y, below] = SHADOW[shadow];
  const [fw, fh] = [w + 2 * x, h + y + below];
  const scale = Math.min(1, maxW / fw, maxH / fh);
  return { w: fw * scale, h: fh * scale, scale, x, y };
}

/** Puts a copy of the window in the box. ponytail: a still one, where the Shell's keeps moving. */
export const copyOf = (id: string) => (box: HTMLElement) => {
  const el = document.querySelector<HTMLElement>(`.window[data-win="${id}"]`);
  if (!el) return;
  const copy = el.cloneNode(true) as HTMLElement;
  const [from, to] = [el, copy].map((root) => [...root.querySelectorAll<HTMLElement>('*')]);
  copy.classList.remove('hidden', 'overviewing', 'ov-hidden', 'opening', 'unminimizing');
  copy.style.translate = 'none';
  copy.style.scale = '1';
  for (const name of ['data-win', 'data-app', 'role', 'aria-label', 'tabindex']) copy.removeAttribute(name);
  // No page may take a picture of another site, so the site is loaded once more, without its scripts.
  copy.querySelectorAll('iframe').forEach((f) => f.setAttribute('sandbox', ''));
  copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  box.replaceChildren(copy);
  from.forEach((e, i) => {
    if (e.scrollTop || e.scrollLeft) to[i].scrollTo({ top: e.scrollTop, left: e.scrollLeft, behavior: 'instant' });
    if (e instanceof HTMLCanvasElement && e.width && e.height) (to[i] as HTMLCanvasElement).getContext('2d')?.drawImage(e, 0, 0);
  });
};
