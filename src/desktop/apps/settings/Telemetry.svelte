<svelte:options css="injected" />

<script lang="ts">
  // The Telemetry page: cc-telemetry-page.blp and .c. Nothing is sent anywhere, whatever is chosen.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import LearnMore from './LearnMore.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  const MODES = ['never', 'automatic', 'manual'];
  const w = useWindow();
  /** A window of its own, attached to this one. */
  async function showReport() {
    const view = (await import('./SystemReport.svelte')).default;
    void launch('settings', undefined, { view, size: { w: 535, h: 600, minW: 535, minH: 600 }, title: 'System Report', parent: w.win.id });
  }
</script>

<Panel title="Telemetry" from="Privacy & Security" {onback}>
  <PreferencesPage>
    <Group title="Error Reporting" description="Help us address technical problems by sharing error reports with the Ubuntu team. Reports are sent anonymously and are scrubbed of personal data.">
      <div class="adw-boxed-list">
        <ComboRow title="Send error reports to Canonical" items={['Never', 'Automatic', 'Manual']} bind:selected={() => MODES.indexOf(prefs.errorReports), (i) => updatePrefs({ errorReports: MODES[i] })} />
      </div>
      <LearnMore text="Learn more about error reporting" url="https://www.ubuntu.com/legal/terms-and-policies/privacy-policy" />
    </Group>
    <Group title="System Reporting" description="Help us improve Ubuntu features and compatibility by sharing system reports with Canonical. Reports are sent anonymously and do not contain any personal data.">
      <div class="adw-boxed-list">
        <SwitchRow title="Send a system report every month" checked={prefs.monthlyReport} onchange={(monthlyReport) => updatePrefs({ monthlyReport })} />
        <SwitchRow title="Send a system report when upgrading to a new Ubuntu version" checked={prefs.upgradeReport} onchange={(upgradeReport) => updatePrefs({ upgradeReport })} />
      </div>
    </Group>
    <div class="adw-group">
      <ButtonRow title="Show Report" arrow onactivate={showReport} />
      <LearnMore text="Learn more about system reporting" url="https://canonical.com/legal/systems-information-notice" />
    </div>
  </PreferencesPage>
</Panel>
