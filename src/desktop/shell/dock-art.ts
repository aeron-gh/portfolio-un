// Yaru draws an icon anew for each size it is made for. The dock's usual 48px files are in ../icons.
const files = import.meta.glob('./dock-icons/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** GTK's rule: the next bigger drawing, scaled down. */
export const dockArt = (name: string, size: number): string | undefined =>
  files[`./dock-icons/${size <= 16 ? 16 : size <= 24 ? 24 : size <= 32 ? 32 : size <= 48 ? 48 : 256}/${name}.png`];
