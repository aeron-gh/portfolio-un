<script lang="ts">
  import { appById, isAvailable } from '../apps/registry';
  import { safeStorage } from '../system/settings';
  import { endSession, openEndSession } from '../system/end-session.svelte';
  import { prefs } from '../system/prefs.svelte';
  import { dispatch, session } from '../system/session.svelte';
  import { actionFor, createOverlayKey, type Action } from '../system/shortcuts';
  import { appWindows, moveToWorkspace, runningApps, switchWorkspace } from '../wm/windows';
  import { close, focus, launch, minimize, showDesktop, tile, toggleMaximize, unmaximize, wm } from '../wm/wm.svelte';
  import { dockItems, hotkeyApp, loadPins } from './dock';
  import { toggleApps, toggleOverview } from './overview.svelte';
  import { togglePanel } from './panel.svelte';
  import { commitSwitch, endSwitch, heldIn, inputSwitch, listKeys, released, startSwitch, stepSwitch, switcher, type Held } from './switcher.svelte';

  const overlay = createOverlayKey();
  const back = (action: string) => action.endsWith('back');
  const focused = () => wm.wins.find((w) => w.id === wm.focused);

  function dockApp(n: number, newWindow: boolean) {
    const items = dockItems({
      pins: loadPins(safeStorage()),
      running: runningApps(wm),
      focusedApp: null,
      windows: (a) => appWindows(wm, a).length,
      available: (a) => isAvailable(appById(a)),
      trash: { show: false, full: false },
    });
    const app = hotkeyApp(items, n);
    if (!app) return;
    const wins = appWindows(wm, app);
    if (newWindow || !wins.length) launch(app);
    else focus(wins[0].id);
  }

  function run(action: Action, held: Held) {
    const win = focused();
    if (typeof action === 'object') {
      if ('dock' in action) return dockApp(action.dock, action.newWindow);
      return void import('./more-keys').then((m) => ('command' in action ? m.runCommand(action.command) : m.runBinding(action.binding)));
    }
    switch (action) {
      case 'apps': return toggleApps();
      case 'quick-settings': return togglePanel('quick-settings', true);
      case 'date-menu': return togglePanel('date-menu', true);
      case 'lock': return dispatch('lock');
      case 'logout': return openEndSession('log-out');
      case 'show-desktop': return showDesktop();
      case 'terminal': return launch('terminal');
      case 'switch-windows': case 'switch-windows-back': return startSwitch('windows', back(action), held);
      case 'switch-apps': case 'switch-apps-back': return startSwitch('apps', back(action), held);
      case 'switch-group': case 'switch-group-back': return startSwitch('apps', back(action), held, true);
      case 'switch-input': case 'switch-input-back': return inputSwitch.start?.(back(action), held);
      case 'workspace-prev': return switchWorkspace(wm, wm.workspace - 1);
      case 'workspace-next': return switchWorkspace(wm, wm.workspace + 1);
    }
    if (!win) return;
    switch (action) {
      case 'maximize': if (win.state !== 'maximized') toggleMaximize(win.id); return;
      case 'unmaximize': return unmaximize(win.id);
      case 'toggle-maximize': return toggleMaximize(win.id);
      case 'minimize': return minimize(win.id);
      case 'close': return close(win.id);
      case 'tile-left': return tile(win.id, 'left');
      case 'tile-right': return tile(win.id, 'right');
      case 'move-prev': case 'move-next': {
        const to = wm.workspace + (action === 'move-next' ? 1 : -1);
        moveToWorkspace(wm, win.id, to);
        switchWorkspace(wm, to);
        focus(win.id);
      }
    }
  }

  /** Keys pressed in an app's window come here before the app, but not while it waits for a new shortcut. */
  function inApp(e: KeyboardEvent) {
    const win = (e.target as Element).closest?.('.window');
    return !!win && !win.querySelector('[data-grabs-keys]');
  }

  function onkeydown(e: KeyboardEvent) {
    // The lock screen sits on top of a live session; an end-session dialog takes every key, as GNOME's modal grab does.
    if (session.state !== 'session' || endSession.kind) return;
    overlay.down(e);
    const action = actionFor(e, prefs);
    if (!action && !switcher.kind) return; // an open switcher takes every key
    e.preventDefault();
    e.stopPropagation();
    if (!switcher.kind) return run(action!, heldIn(e));
    const step = typeof action === 'string' ? action : '';
    const group = switcher.kind === 'apps' && step.startsWith('switch-group');
    if (group || step.startsWith(`switch-${switcher.kind}`)) stepSwitch(back(step) ? -1 : 1, group);
    else if (e.key === 'ArrowRight') stepSwitch(1);
    else if (e.key === 'ArrowLeft') stepSwitch(-1);
    else if (e.key === 'Escape' || e.key === 'Tab') endSwitch();
    else if (e.key === 'Enter' || e.key === ' ') commitSwitch();
    else listKeys.press?.(e);
  }

  function onkeyup(e: KeyboardEvent) {
    if (session.state !== 'session' || endSession.kind) return;
    if (overlay.up(e) && prefs.overlayKey && !switcher.kind) toggleOverview();
    released(e);
  }
</script>

<svelte:window onkeydowncapture={(e) => inApp(e) && onkeydown(e)} onkeydown={(e) => !inApp(e) && onkeydown(e)} {onkeyup} />
