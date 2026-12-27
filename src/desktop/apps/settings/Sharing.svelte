<svelte:options css="injected" />

<script lang="ts">
  // The Sharing page: cc-sharing-panel.blp and .c. File Sharing needs gnome-user-share, which Ubuntu does not install.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import multimedia from './art/applications-multimedia-symbolic.svg?url';
  import { sharing } from './connection.svelte';
  import MediaSharing from './MediaSharing.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let name = $state(prefs.deviceName);
  let media = $state(false);
</script>

{#snippet dialogs()}{#if media}<MediaSharing onclose={() => (media = false)} />{/if}{/snippet}

<Panel title="Sharing" {dialogs}>
  <PreferencesPage>
    <div class="name"><EntryRow title="Device Name" bind:value={name} onapply={(deviceName) => updatePrefs({ deviceName })} /></div>
    <div class="adw-boxed-list">
      <ListRow title="Media Sharing" subtitle="Stream music, photos and videos to devices on the current network" value={sharing().status} onactivate={() => (media = true)}>
        {#snippet prefix()}<span class="sym" style:--icon={`url(${multimedia})`}></span>{/snippet}
      </ListRow>
    </div>
  </PreferencesPage>
</Panel>

<style>
  .name { margin-bottom: 12px; }
</style>
