// What a window frame shares with the app inside it. Apps draw their own header bar (as GTK apps do), and the
// header needs the window it belongs to and the frame's drag-to-move handler.
import { getContext, onMount, setContext } from 'svelte';
import type { Win } from './windows';
import { guardClose } from './wm.svelte';

export type WindowContext = { readonly win: Win; startMove: (e: PointerEvent) => void };

const KEY = Symbol('window');

export function provideWindow(context: WindowContext): void {
  setContext(KEY, context);
}

export function useWindow(): WindowContext {
  return getContext<WindowContext>(KEY);
}

/** Closing a window with a dialog open closes only the dialog (adw-dialog-host.c:200). Gives back what ends that. */
export function closesFirst(close: () => void): () => void {
  const id = useWindow()?.win.id;
  let end = () => {};
  if (id) onMount(() => (end = guardClose(id, () => (close(), false))));
  return () => end();
}
