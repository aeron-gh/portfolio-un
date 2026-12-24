<svelte:options css="injected" />

<script lang="ts">
  // The Screen Lock page: cc-screen-page.blp and .c. The delay is the same one as on the Power page.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import NumberRow from './NumberRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { BLANK_DELAYS, duration } from './texts';

  let { onback }: { onback: () => void } = $props();
  const seconds = (values: number[]): [number, string][] => values.map((s) => [s, duration(s)]);
</script>

<Panel title="Screen Lock" from="Privacy & Security" {onback}>
  <PreferencesPage description="Automatically locking the screen prevents others from accessing the device while you're away">
    <div class="adw-boxed-list">
      <NumberRow
        title="Blank Screen Delay"
        subtitle="Period of inactivity until screen blanks"
        choices={[...seconds(BLANK_DELAYS), [0, 'Never']]}
        value={prefs.blank ? prefs.blankDelay : 0}
        onchange={(s) => updatePrefs(s ? { blank: true, blankDelay: s } : { blank: false })}
      />
      <SwitchRow title="Automatic Screen Lock" subtitle="Locks the screen after it blanks" checked={prefs.autoLock} onchange={(autoLock) => updatePrefs({ autoLock })} />
      <NumberRow
        title="Automatic Screen Lock Delay"
        subtitle="Time from screen blank to screen lock"
        disabled={!prefs.autoLock}
        choices={[[0, 'Screen Turns Off'], ...seconds([30, 60, 120, 180, 300, 1800, 3600])]}
        value={prefs.lockDelay}
        onchange={(lockDelay) => updatePrefs({ lockDelay })}
      />
      <SwitchRow title="Lock Screen Notifications" checked={prefs.lockScreenNotifications} onchange={(lockScreenNotifications) => updatePrefs({ lockScreenNotifications })} />
      <SwitchRow title="Lock Screen on Suspend" checked={prefs.lockOnSuspend} onchange={(lockOnSuspend) => updatePrefs({ lockOnSuspend })} />
    </div>
  </PreferencesPage>
</Panel>
