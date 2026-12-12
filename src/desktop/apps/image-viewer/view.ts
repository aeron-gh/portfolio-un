// Image Viewer's rules (Loupe 50.0): folder order, window size, zoom steps, Properties wording.
import type { FsNode } from '../../fs/vfs';

export type Size = { w: number; h: number };

const collator = new Intl.Collator('en', { numeric: true });
/** file_model.rs: the folder's image files that are not hidden, by name with numbers in order. */
export const imagesIn = (nodes: FsNode[]): string[] =>
  nodes.filter((n) => n.kind === 'file' && n.mime?.startsWith('image/') && !n.name.startsWith('.')).map((n) => n.name).sort(collator.compare);

/** rendering.rs:151-229: a share of the screen's area, never above 100 %, inside the screen. */
export function firstSize(img: Size, screen: Size): Size {
  const share = screen.w * screen.h <= 1280 * 1024 ? 0.8 : 0.4;
  const s = Math.min(1, Math.sqrt(((screen.w * screen.h) / (img.w * img.h)) * share), (screen.w - 20) / img.w, (screen.h - 105) / img.h);
  return { w: Math.round(img.w * s), h: Math.round(img.h * s) };
}

export const STEP = 1.5; // image.rs ZOOM_FACTOR_BUTTON
export const WHEEL = 1.3; // ZOOM_FACTOR_SCROLL_WHEEL, per notch
export const MAX_ZOOM = 20;
export const LEVELS = [3, 2, 1, 0.66, 0.5]; // the zoom popover's rows

export const turned = (s: Size, deg: number): Size => (deg % 180 ? { w: s.h, h: s.w } : s);
/** zoom.rs:50-61: the whole image in view, never enlarged. */
export const bestFit = (img: Size, view: Size) => Math.min(1, view.w / img.w, view.h / img.h);
/** zoom.rs:262-266: a zoom within a quarter step of best fit snaps back to it (null = best fit). */
export function zoomBy(zoom: number, factor: number, fit: number): number | null {
  const next = Math.min(MAX_ZOOM, zoom * factor);
  return next <= fit * 1.125 ? null : next;
}
export const percent = (zoom: number) => `${Math.round(zoom * 10_000) / 100} %`;

export const sizeText = (s: Size) => `${s.w} × ${s.h}`;
// ponytail: glycin's own format names are not in the research folder, so the file type names it.
const FORMATS: Record<string, string> = { 'image/avif': 'AVIF', 'image/png': 'PNG', 'image/jpeg': 'JPEG', 'image/gif': 'GIF', 'image/webp': 'WebP', 'image/svg+xml': 'SVG' };
export const formatName = (mime: string) => FORMATS[mime] ?? 'Unknown';
/** util.rs datetime_fmt: "%x %X", which en_US glibc writes as 12/31/2026 11:59:59 PM. */
export function stamp(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  return `${date} ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}`;
}
