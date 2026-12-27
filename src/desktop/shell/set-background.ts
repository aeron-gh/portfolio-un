// The wallpaper portal: an app asks for a new background, and a window over it shows the picture first.
import { launch } from '../wm/wm.svelte';
import SetBackground from './SetBackground.svelte';

/** wallpaperdialog.ui: 500 wide, and as tall as its preview needs. */
const size = { w: 500, h: 302, minW: 432, minH: 302 };

/** onset: the visitor pressed Set. */
export const askBackground = (parent: string, path: string, onset?: () => void) => launch('files', { path, onset }, { view: SetBackground, size, title: 'Set Background', parent });
