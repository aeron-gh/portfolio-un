// cc-crop-area.c: a square cut out of a picture, in whole pixels of that picture. Pure (unit-tested).
export type Size = { w: number; h: number };
export type Crop = { x: number; y: number; size: number };
export type Rect = Size & { x: number; y: number };
/** Where a drag begins: 'move' inside, a side or a corner by its compass letters, or '' outside. */
export type Zone = '' | 'move' | 'n' | 's' | 'w' | 'e' | 'nw' | 'ne' | 'sw' | 'se';

const MIN = 48; // on the screen
const REACH = 12; // tolerance
const { trunc, min, max } = Math;
const clamp = (v: number, low: number, high: number) => (v > high ? high : v < low ? low : v);

/** update_image_and_crop: the picture as large as fits, in the middle. */
export function fit(pic: Size, room: Size): { scale: number; x: number; y: number; w: number; h: number } {
  const scale = min(room.w / pic.w, room.h / pic.h);
  const [w, h] = [trunc(pic.w * scale), trunc(pic.h * scale)];
  return { scale, w, h, x: trunc((room.w - w) / 2), y: trunc((room.h - h) / 2) };
}

/** 80% of the shorter side to begin with, in the middle. */
export function firstCrop(pic: Size, room: Size): Crop {
  const { scale, w, h } = fit(pic, room);
  const size = trunc(max(min(w * 0.8, h * 0.8), MIN) / scale);
  return { size, x: trunc((pic.w - size) / 2), y: trunc((pic.h - size) / 2) };
}

/** get_scaled_crop: the square on the screen, in whole pixels, from the picture's corner. */
export function onScreen(crop: Crop, at: { scale: number; x: number; y: number }): Rect {
  const line = (from: number, start: number) => {
    const first = trunc(from + start * at.scale);
    return [first - from, trunc(from + (start + crop.size) * at.scale - first)];
  };
  const [[x, w], [y, h]] = [line(at.x, crop.x), line(at.y, crop.y)];
  return { x, y, w, h };
}

/** find_location, for that square. */
export function zoneAt(square: Rect, x: number, y: number): Zone {
  const range = (v: number, from: number, size: number) => (v < from - REACH ? 0 : v <= from + REACH ? 1 : v < from + size - REACH ? 2 : v <= from + size + REACH ? 3 : 4);
  const row = (['', 'n', 'move', 's', ''] as const)[range(y, square.y, square.h)];
  const column = (['', 'w', 'move', 'e', ''] as const)[range(x, square.x, square.w)];
  if (!row || !column) return '';
  return (row === 'move' ? column : column === 'move' ? row : row + column) as Zone;
}

/** on_drag_update: the pointer's place `at` and its step `by` since the last time, both in the picture's pixels. */
export function drag(crop: Crop, zone: Zone, pic: Size, scale: number, at: { x: number; y: number }, by: { x: number; y: number }): Crop {
  if (!zone) return crop;
  const span = crop.size - 1; // from pixel to pixel
  const [left, top, right, bottom] = [crop.x, crop.y, crop.x + span, crop.y + span];
  const [toRight, toBottom] = [pic.w - right - 1, pic.h - bottom - 1];
  if (zone === 'move') return { ...crop, x: left + clamp(by.x, -left, toRight), y: top + clamp(by.y, -top, toBottom) };
  const [n, s, w, e] = ['n', 's', 'w', 'e'].map((side) => zone.includes(side));
  // A side grows both ways across, so the nearer edge ends it.
  const most = span + min(n ? top : s ? toBottom : 2 * min(top, toBottom), w ? left : e ? toRight : 2 * min(left, toRight));
  const wanted = max(...[n && bottom - at.y, s && at.y - top, w && right - at.x, e && at.x - left].filter((v) => v !== false));
  const next = clamp(wanted, min(trunc(MIN / scale), most), most);
  const half = trunc(next / 2);
  return {
    size: next + 1,
    x: w ? right - next : e ? left : trunc((left + right) / 2) - half,
    y: n ? bottom - next : s ? top : trunc((top + bottom) / 2) - half,
  };
}
