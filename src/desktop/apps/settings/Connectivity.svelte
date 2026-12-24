<svelte:options css="injected" />

<script lang="ts">
  // The Connectivity page: cc-connectivity-page.blp.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
</script>

<Panel title="Connectivity" from="Privacy & Security" {onback}>
  <PreferencesPage>
    <Group description="Connectivity checking is used to detect connection issues and helps you to stay online. If your network communications are being monitored, it could be used to gather technical information about this computer.">
      <div class="adw-boxed-list">
        <SwitchRow title="Connectivity Checking" checked={prefs.connectivity} onchange={(connectivity) => updatePrefs({ connectivity })} />
      </div>
    </Group>
  </PreferencesPage>
</Panel>
