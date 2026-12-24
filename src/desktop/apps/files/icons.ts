// The icons only Files uses, next to it so they load with it. Each file icon comes at two sizes.
import { fs, fsState } from '../../fs/fs.svelte';
import type { FsNode } from '../../fs/vfs';
import { icon } from '../icons';
import { customIconPath, imageUrl } from '../../shell/file-icons';

const files = import.meta.glob('./icons/**/*.{png,webp,svg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** A symbolic icon: drawn in the text colour. */
export const sym = (name: string) => files[`./icons/sym/${name}.svg`] ?? icon(name);

/** A file's full-colour icon, sharp at `size` even on a high-density screen. */
export const fileIcon = (name: string, size: number) => files[size > 96 ? `./icons/256/${name}.webp` : `./icons/48/${name}.png`] ?? icon(name);

/** get_custom_icon comes first: its image, or the plain file icon if the image cannot load. */
export function customIcon(path: string, node: FsNode, size: number): string | null {
  const image = customIconPath(path, node);
  void fsState.version; // drawn again when the image comes or goes
  return image && (imageUrl(fs().stat(image)) ?? fileIcon('text-x-generic', size));
}
