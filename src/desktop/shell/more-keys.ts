// The shortcuts that have no key until Settings gives them one, and the custom ones.
import { PROGRAMS } from '../apps/terminal/commands';
import { Shell } from '../apps/terminal/shell';
import { openPath } from '../apps/opener';
import { appById, isAvailable, type AppId } from '../apps/registry';
import { fs } from '../fs/fs.svelte';
import { openEndSession } from '../system/end-session.svelte';
import { settings, updateSettings } from '../system/settings.svelte';
import { moveToWorkspace, switchWorkspace, workspaceCount } from '../wm/windows';
import { focus, launch, wm } from '../wm/wm.svelte';
import { showOverview, toggleOverview } from './overview.svelte';

const open = (app: AppId, args?: unknown) => isAvailable(appById(app)) && void launch(app, args);

const RUN: Record<string, () => void> = {
  home: () => open('files'),
  www: () => open('firefox'),
  help: () => open('help'),
  media: () => open('music'),
  'control-center': () => open('settings'),
  search: () => showOverview(),
  'toggle-overview': toggleOverview,
  reboot: () => openEndSession('restart'),
  shutdown: () => openEndSession('power-off'),
  'volume-mute': () => updateSettings({ muted: !settings.muted }),
  'volume-up': () => updateSettings({ volume: Math.min(100, settings.volume + 6), muted: false }), // volume-step
  'volume-down': () => updateSettings({ volume: Math.max(0, settings.volume - 6) }),
};

/** By GSettings key. ponytail: the others (screenshots, zoom…) do nothing, their features are not built. */
export function runBinding(id: string): void {
  RUN[id]?.();
  const to = /^(switch|move)-to-workspace-(\d|last)$/.exec(id);
  if (!to) return;
  const n = to[2] === 'last' ? workspaceCount(wm) - 1 : Number(to[2]) - 1;
  const win = wm.wins.find((w) => w.id === wm.focused);
  if (to[1] === 'move') {
    if (!win) return;
    moveToWorkspace(wm, win.id, n);
  }
  switchWorkspace(wm, n);
  if (to[1] === 'move') focus(win!.id);
}

/** A custom shortcut's command, in a shell nobody sees. */
export function runCommand(command: string): void {
  const host = {
    columns: () => 80,
    exit: () => {},
    open: (path: string | null, app?: string, args?: unknown) => {
      if (path) void (app && appById(app as AppId).open ? appById(app as AppId).open!(path) : openPath(path));
      else if (app) open(app as AppId, args);
    },
  };
  new Shell(fs(), host, PROGRAMS).run(command, () => {});
}
