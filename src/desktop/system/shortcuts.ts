// Ubuntu 26.04 keyboard shortcuts: GNOME Shell 50 keybindings, the window manager's defaults and Ubuntu's overrides.
// A key event in, an action out. The visitor's own OS may take some keys first (Super, Alt+Tab, Alt+F4…): every action
// also has a mouse path, and the full-screen session can lock the keys.
import type { Prefs } from './prefs';

export type Action =
  | 'apps' | 'quick-settings' | 'date-menu' | 'lock' | 'logout'
  | 'maximize' | 'unmaximize' | 'toggle-maximize' | 'minimize' | 'close' | 'tile-left' | 'tile-right'
  | 'switch-windows' | 'switch-windows-back' | 'switch-apps' | 'switch-apps-back' | 'switch-group' | 'switch-group-back'
  | 'switch-input' | 'switch-input-back'
  | 'show-desktop' | 'terminal' | 'workspace-prev' | 'workspace-next' | 'move-prev' | 'move-next'
  | { dock: number; newWindow: boolean }
  /** One with no part in the first download, by its GSettings key. */
  | { binding: string }
  /** A custom shortcut's. */
  | { command: string };

export type KeyLike = Pick<KeyboardEvent, 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;
export type Keys = Pick<Prefs, 'keys' | 'customKeys' | 'tiling'>;

// By GSettings key, with its start keys. S = Super, C = Ctrl, A = Alt, s = Shift, always in that order.
export const BINDINGS: Record<string, [Action, ...string[]]> = {
  'toggle-application-view': ['apps', 'S KeyA'],
  'toggle-quick-settings': ['quick-settings', 'S KeyS'],
  'toggle-message-tray': ['date-menu', 'S KeyV', 'S KeyM'],
  screensaver: ['lock', 'S KeyL'],
  logout: ['logout', 'CA Delete'],
  terminal: ['terminal', 'CA KeyT'],
  maximize: ['maximize', 'S ArrowUp'],
  unmaximize: ['unmaximize', 'S ArrowDown', 'A F5'],
  'toggle-tiled-left': ['tile-left', 'S ArrowLeft'],
  'toggle-tiled-right': ['tile-right', 'S ArrowRight'],
  'toggle-maximized': ['toggle-maximize', 'A F10'],
  minimize: ['minimize', 'S KeyH'],
  close: ['close', 'A F4'],
  'switch-windows': ['switch-windows', 'A Tab'],
  'switch-windows-backward': ['switch-windows-back', 'As Tab'],
  'switch-applications': ['switch-apps', 'S Tab'],
  'switch-applications-backward': ['switch-apps-back', 'Ss Tab'],
  'switch-group': ['switch-group', 'S Backquote', 'A Backquote'],
  'switch-group-backward': ['switch-group-back', 'Ss Backquote', 'As Backquote'],
  'switch-input-source': ['switch-input', 'S Space'],
  'switch-input-source-backward': ['switch-input-back', 'Ss Space'],
  'show-desktop': ['show-desktop', 'SC KeyD', 'CA KeyD', 'S KeyD'],
  'switch-to-workspace-left': ['workspace-prev', 'S PageUp', 'SA ArrowLeft', 'CA ArrowLeft'],
  'switch-to-workspace-right': ['workspace-next', 'S PageDown', 'SA ArrowRight', 'CA ArrowRight'],
  'move-to-workspace-left': ['move-prev', 'Ss PageUp', 'SAs ArrowLeft', 'CAs ArrowLeft'],
  'move-to-workspace-right': ['move-next', 'Ss PageDown', 'SAs ArrowRight', 'CAs ArrowRight'],
};
/** Ubuntu's tiling extension takes the first key of these four, and leaves the window manager none. */
export const TILED = ['maximize', 'unmaximize', 'toggle-tiled-left', 'toggle-tiled-right'];

export const START: Keys = { keys: {}, customKeys: [], tiling: true };

export const comboOf = (e: KeyLike) => `${e.metaKey ? 'S' : ''}${e.ctrlKey ? 'C' : ''}${e.altKey ? 'A' : ''}${e.shiftKey ? 's' : ''} ${e.code}`;

export function actionFor(e: KeyLike, { keys, customKeys, tiling }: Keys = START): Action | null {
  const combo = comboOf(e);
  const custom = customKeys.find((c) => c.key === combo);
  if (custom) return { command: custom.command };
  // What was set in Settings goes before the start keys of the others.
  for (const id in keys) if (keys[id].split(',').includes(combo)) return BINDINGS[id]?.[0] ?? { binding: id };
  for (const id in BINDINGS) {
    const [action, first, ...rest] = BINDINGS[id] as [Action, string, ...string[]];
    if (tiling && TILED.includes(id) ? first === combo : !(id in keys) && [first, ...rest].includes(combo)) return action;
  }
  const digit = /^(SC?) Digit([1-9])$/.exec(combo);
  return digit && { dock: Number(digit[2]), newWindow: digit[1] === 'SC' };
}

/** mutter's overlay key: Super pressed and released with nothing in between toggles the Overview. */
export function createOverlayKey(): { down(e: { key: string }): void; up(e: { key: string }): boolean } {
  let armed = false;
  const isSuper = (key: string) => key === 'Meta' || key === 'OS';
  return {
    down(e) {
      armed = isSuper(e.key);
    },
    up(e) {
      const fire = armed && isSuper(e.key);
      armed = false;
      return fire;
    },
  };
}
