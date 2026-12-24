<svelte:options css="injected" />

<script lang="ts">
  // The Cameras page: cc-camera-page.blp.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PermittedApps from './PermittedApps.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
</script>

<Panel title="Cameras" from="Privacy & Security" {onback}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Camera Access" subtitle="Allow permitted apps to use cameras" checked={prefs.camera} onchange={(camera) => updatePrefs({ camera })} />
    </div>
    <PermittedApps
      description="The following sandboxed apps have been given permission to use cameras. Apps that are not sandboxed can use cameras without asking for permission."
      none="No sandboxed apps have asked for camera access"
    />
  </PreferencesPage>
</Panel>
