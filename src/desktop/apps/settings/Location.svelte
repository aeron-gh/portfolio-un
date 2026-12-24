<svelte:options css="injected" />

<script lang="ts">
  // The Location page: cc-location-page.blp. Automatic Time Zone counts only while it is on.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { updateSettings } from '../../system/settings.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PermittedApps from './PermittedApps.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  function set(location: boolean) {
    updatePrefs({ location });
    if (location && prefs.autoZone) updateSettings({ timeZone: null });
  }
</script>

<Panel title="Location" from="Privacy & Security" {onback}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Automatic Device Location" subtitle="Use sources like GPS and cellular to determine device location" checked={prefs.location} onchange={set} />
    </div>
    <PermittedApps
      description="The following sandboxed apps have been given access to location data. Apps that are not sandboxed can access location data without asking for permission."
      none="No sandboxed apps have asked for location access"
    />
  </PreferencesPage>
</Panel>
