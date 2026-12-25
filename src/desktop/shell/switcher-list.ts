// The sums of altTab.js and switcherPopup.js for the size and the place of a list.
const GAP = 12;
/** The list's border and padding, on one side. */
const EDGE = 13;

const SIZES = [64, 48, 32, 22, 16];
/** The tiling list begins with larger icons. */
export const TILING_SIZES = [96, 64, 48, 32, 22];

/** AppSwitcher._setIconSize: smaller icons until every app fits into this width. */
export function iconSize(apps: number, space: number, sizes = SIZES): number {
  const fits = (size: number) => (size + 30) * apps + GAP * (apps - 1) <= space - 24;
  return apps < 2 ? sizes[0] : (sizes.find(fits) ?? sizes[4]);
}

/** SwitcherList.highlight: how far the row of entries scrolls to show the one at x, in a view this wide. */
export function scrollTo(now: number, x: number, w: number, view: number): number {
  if (x < now) return x;
  return x - now + w > view + EDGE ? x + w - view : now;
}

/** AppSwitcherPopup.vfunc_allocate: an app's windows sit under its entry, but on the screen. */
export function windowsAt(center: number, windows: number, screen: number): number {
  const w = Math.min(screen, 272 * windows + GAP * (windows - 1) + 2 * EDGE);
  return Math.max(0, Math.min(Math.floor(center - w / 2), screen - w));
}

/** ThumbnailSwitcher.addClones: the height for the pictures, in this much space under the list of apps. */
export const pictureHeight = (space: number): number => Math.min(256, space - 66);
