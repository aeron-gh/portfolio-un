// The bell: the alert sound and, with Visual Alerts on, a flash (core/bell.c and compositor/compositor.c in mutter).
import bell from '../apps/settings/sounds/bell.oga?url';
import click from '../apps/settings/sounds/click.ogg?url';
import hum from '../apps/settings/sounds/hum.ogg?url';
import string from '../apps/settings/sounds/string.ogg?url';
import swing from '../apps/settings/sounds/swing.ogg?url';
import { access } from './access.svelte';
import { play } from './play';
import { prefs } from './prefs.svelte';

export const ALERTS: [id: string, name: string, file?: string][] = [['none', 'None'], ['default', 'Default', bell], ['click', 'Click', click], ['string', 'String', string], ['swing', 'Swing', swing], ['hum', 'Hum', hum]];

export function playAlert(): void {
  const file = ALERTS.find(([id]) => id === prefs.alertSound)?.[2];
  if (file) void play(file, 0, prefs.systemMuted ? 0 : prefs.systemVolume / 100);
}

/** win: the window it comes from. */
export function ring(win: string): void {
  if (access.visualAlerts) flash(access.flashWindow ? document.querySelector(`[data-win="${win}"]`) : null);
  playAlert();
}

let last = -Infinity;
function flash(win: Element | null): void {
  const now = performance.now();
  const ago = now - last;
  if (ago < 500) return; // MIN_TIME_BETWEEN_VISUAL_ALERTS_MS: at most 3 flashes a second are safe to look at
  last = now;
  const black = document.createElement('div');
  black.dataset.flash = '';
  black.style.cssText = `position: ${win ? 'absolute' : 'fixed'}; inset: 0; z-index: 2000; background: #000; pointer-events: none`;
  (win ?? document.body).append(black);
  // Two flashes are three runs in mutter: dark, light, dark. Soon after another there is one: dark, light.
  black.animate({ opacity: [0, 192 / 255] }, { duration: 50, easing: 'cubic-bezier(.333, 0, .667, .333)', direction: 'alternate', iterations: ago < 3000 ? 2 : 3 }).onfinish = () => black.remove();
}
