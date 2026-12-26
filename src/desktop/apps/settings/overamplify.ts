// The Overamplification switch, on the Sound page and under Accessibility > Hearing.
import { updatePrefs } from '../../system/prefs.svelte';
import { settings, updateSettings } from '../../system/settings.svelte';

export function overamplify(on: boolean): void {
  updatePrefs({ overamplify: on });
  if (!on && settings.volume > 100) updateSettings({ volume: 100 });
}
