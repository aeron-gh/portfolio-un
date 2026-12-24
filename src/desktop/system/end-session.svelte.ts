// The end-session dialog that is open, if any, and the suspended (dark) screen.
import type { EndSessionKind } from './end-session';
import { prefs } from './prefs.svelte';
import { dispatch } from './session.svelte';

export const endSession: { kind: EndSessionKind | null; suspended: boolean } = $state({ kind: null, suspended: false });

export function openEndSession(kind: EndSessionKind): void {
  endSession.kind = kind;
}

export function cancelEndSession(): void {
  endSession.kind = null;
}

export function confirmEndSession(): void {
  const kind = endSession.kind;
  endSession.kind = null;
  if (kind === 'log-out') dispatch('logout');
  else if (kind === 'restart') dispatch('restart');
  else if (kind === 'power-off') dispatch('powerOff');
}

/** Suspend: GNOME locks the screen, unless Settings says not to. Then it is dark until a key or click. */
export function suspend(): void {
  endSession.suspended = true;
  if (prefs.lockOnSuspend) dispatch('lock');
}

export function wake(): void {
  endSession.suspended = false;
}
