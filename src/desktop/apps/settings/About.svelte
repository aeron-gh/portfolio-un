<svelte:options css="injected" />

<script lang="ts">
  // The About page: cc-about-page.blp and .c.
  import { fs } from '../../fs/fs.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import { formatSize, MACHINE } from './machine';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import SystemDetails from './SystemDetails.svelte';

  let { onback }: { onback: () => void } = $props();
  let details = $state(false);
  let name = $state(prefs.deviceName);

  const os = /PRETTY_NAME="(.*)"/.exec(fs().read('/etc/os-release'))?.[1] ?? 'Unknown';
  const rows = [
    ['Operating System', os],
    ['Hardware Model', MACHINE.model],
    ['Processor', MACHINE.processor],
    ['Memory', formatSize(MACHINE.memory, true)],
    ['Disk Capacity', formatSize(MACHINE.disk)],
  ].filter(([, value]) => value);
</script>

{#snippet dialogs()}{#if details}<SystemDetails {os} onclose={() => (details = false)} />{/if}{/snippet}

<Panel title="About" from="System" {onback} {dialogs}>
  <PreferencesPage>
    <EntryRow title="Device Name" bind:value={name} onapply={(deviceName) => updatePrefs({ deviceName })} />
    <div class="adw-boxed-list">
      {#each rows as [title, value] (title)}
        <div class="adw-row property"><span class="titles"><span>{title}</span><span class="subtitle selectable">{value}</span></span></div>
      {/each}
      <ListRow title="System Details" onactivate={() => (details = true)} />
    </div>
  </PreferencesPage>
</Panel>

<style>
  .selectable { user-select: text; }
</style>
