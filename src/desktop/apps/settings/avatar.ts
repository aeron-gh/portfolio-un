// AdwAvatar without a picture: the initials on one of 14 colours (_avatar.scss, adw-avatar.c).
import { avatarColor, initials } from './accounts';

/** Text, top and bottom colour. */
const COLORS = [
  ['#cfe1f5', '#83b6ec', '#337fdc'], ['#caeaf2', '#7ad9f1', '#0f9ac8'], ['#cef8d8', '#8de6b1', '#29ae74'], ['#e6f9d7', '#b5e98a', '#6ab85b'], ['#f9f4e1', '#f8e359', '#d29d09'],
  ['#ffead1', '#ffcb62', '#d68400'], ['#ffe5c5', '#ffa95a', '#ed5b00'], ['#f8d2ce', '#f78773', '#e62d42'], ['#fac7de', '#e973ab', '#e33b6a'], ['#e7c2e8', '#cb78d4', '#9945b5'],
  ['#d5d2f5', '#9e91e8', '#7a59ca'], ['#f2eade', '#e3cf9c', '#b08952'], ['#e5d6ca', '#be916d', '#785336'], ['#d8d7d3', '#c0bfbc', '#6e6d71'],
];
export const colorsOf = (name: string): string[] => COLORS[avatarColor(name)];

const canvas = () => document.createElement('canvas');
const FONT = "'Ubuntu Sans', sans-serif";
/** update_font_size: as big as fits in the circle's square, less a margin that grows with it. */
export function fontSize(name: string, size: number, font = FONT): number {
  const pen = canvas().getContext('2d')!;
  pen.font = `bold ${44 / 3}px ${font}`;
  const room = size / 1.4142 - Math.max(size * 0.4 - 5, 0);
  return Math.min(room, (18 * room) / Math.ceil(pen.measureText(initials(name)).width || 1));
}

/** update_generated_avatar: the initials as a picture, for the login screen and the Shell. */
export function drawAvatar(name: string, font = FONT): string {
  const c = Object.assign(canvas(), { width: 256, height: 256 });
  const pen = c.getContext('2d')!;
  const [fg, top, bottom] = colorsOf(name);
  const fill = pen.createLinearGradient(0, 0, 0, 256);
  fill.addColorStop(0, top);
  fill.addColorStop(1, bottom);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 256, 256);
  pen.fillStyle = fg;
  pen.font = `bold ${(fontSize(name, 120, font) * 256) / 120}px ${font}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(initials(name), 128, 132);
  return c.toDataURL().replace('data:image/png', GENERATED);
}
const GENERATED = 'data:image/png;name=generated';
export const isGenerated = (picture: string): boolean => picture.startsWith(GENERATED);
