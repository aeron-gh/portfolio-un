// Which app opens a file: Ubuntu 26.04's default applications, and what Settings > Apps changed about them.
import type { FsNode } from '../fs/vfs';
import type { Prefs } from '../system/prefs';
import { appById, isAvailable, type AppId } from './registry';

/** shared-mime-info makes these sub-classes of text/plain (as it does every text/ type), so they open with the text
 *  editor too, and a "text/plain" file filter takes them. */
const TEXT = new Set(['application/json', 'application/x-desktop', 'application/x-shellscript']);
export const isTextMime = (mime: string) => mime.startsWith('text/') || TEXT.has(mime);

/** MimeType= in the launchers of the two snaps, whose types one can take away in Settings. */
export const TYPES: Partial<Record<AppId, readonly string[]>> = {
  firefox: [
    'application/json', 'application/pdf', 'application/rdf+xml', 'application/rss+xml', 'application/x-xpinstall', 'application/xhtml+xml', 'application/xml',
    'audio/flac', 'audio/ogg', 'audio/webm', 'image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/svg+xml', 'image/webp', 'text/html', 'text/xml',
    'video/ogg', 'video/webm', 'x-scheme-handler/chrome', 'x-scheme-handler/http', 'x-scheme-handler/https', 'x-scheme-handler/mailto',
  ],
  'app-center': ['x-scheme-handler/snap', 'x-scheme-handler/appcenter', 'application/vnd.debian.binary-package'],
};

export type Choices = Pick<Prefs, 'photosApp' | 'apps'>;
const NONE: Choices = { photosApp: '', apps: {} };
/** The app says it opens the type, and Settings did not take it away. */
export const takes = (id: AppId, mime: string, { apps }: Choices) => !!TYPES[id]?.includes(mime) && apps[`${id}/${mime}`] !== false;

/** gnome-session's ubuntu-mimeapps.list gives these to Firefox, not to the app made for the kind. */
const WEB = ['text/html', 'application/xhtml+xml'];

/** Every app for a type, the default one first. */
export function handlers(mime: string, choices: Choices = NONE): AppId[] {
  const image = mime.startsWith('image/');
  const own: AppId[] = isTextMime(mime) ? ['text-editor'] : image ? ['image-viewer'] : mime === 'application/pdf' ? ['document-viewer'] : [];
  const others = (['firefox', 'app-center'] as const).filter((id) => takes(id, mime, choices));
  return WEB.includes(mime) || (image && choices.photosApp === 'firefox') ? [...others, ...own] : [...own, ...others];
}

/** The app that opens `node`, or null when nothing installed handles it (the caller shows GNOME's "no app" dialog). */
export function appFor(node: Pick<FsNode, 'kind' | 'mime'>, available: (id: AppId) => boolean = (id) => isAvailable(appById(id)), choices?: Choices): AppId | null {
  const [app] = node.kind === 'dir' ? (['files'] as const) : handlers(node.mime ?? '', choices);
  return app && available(app) ? app : null;
}
