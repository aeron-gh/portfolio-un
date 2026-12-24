<svelte:options css="injected" />

<script lang="ts">
  // The Default Apps page: cc-default-apps-page.blp, cc-default-apps-row.c and cc-removable-media-settings.ui and .c.
  import { untrack } from 'svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import Dialog from '../adw/Dialog.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { appById } from '../registry';
  import { defaults, MEDIA, OTHER_MEDIA, titleOf } from './applications';
  import ChooserRow from './ChooserRow.svelte';
  import Group from './Group.svelte';
  import MediaRow from './MediaRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  const rows = untrack(() => defaults(prefs)); // the default is the first one when the page is made, and stays there
  const others = Object.entries(OTHER_MEDIA);
  let other = $state(false);
  let kind = $state(others[0][1]);
</script>

{#snippet dialogs()}
  {#if other}
    <Dialog title="Other Media Types" width={360} height={294} onclose={() => (other = false)}>
      <div class="other adw-boxed-list">
        <ChooserRow title="Type" first><ComboBox bind:value={kind} options={others.map(([, name]) => name)} label="Type" /></ChooserRow>
        <MediaRow title="Action" type={others.find(([, name]) => name === kind)![0]} alone />
      </div>
    </Dialog>
  {/if}
{/snippet}

<Panel title="Default Apps" from="Apps" {onback} {dialogs}>
  <PreferencesPage>
    <Group title="Default Apps">
      <div class="adw-boxed-list">
        {#each rows as { title, ids } (title)}
          {#if ids.length}
            <!-- Only Photos has more than one app here. -->
            <ComboRow {title} items={ids.map((id) => titleOf(appById(id)))} bind:selected={() => Math.max(0, ids.findIndex((id) => id === prefs.photosApp)), (i) => updatePrefs({ photosApp: ids[i] })} />
          {:else}
            <div class="adw-row"><span class="titles">{title}</span><span class="none">No Apps Available</span></div>
          {/if}
        {/each}
      </div>
    </Group>
    <Group title="Removable Media">
      <div class="adw-boxed-list">
        <SwitchRow title="Media Autostart" subtitle="Start apps or prompt when media is connected" checked={prefs.mediaAutostart} onchange={(mediaAutostart) => updatePrefs({ mediaAutostart })} />
      </div>
    </Group>
    <div class="adw-boxed-list media">
      {#each Object.entries(MEDIA) as [type, title] (type)}<MediaRow {title} {type} disabled={!prefs.mediaAutostart} />{/each}
      <ListRow title="Other Media Types" disabled={!prefs.mediaAutostart} onactivate={() => (other = true)} />
    </div>
  </PreferencesPage>
</Panel>

<style>
  .none { opacity: .55; }
  .other { margin: 24px 12px; }
  .media > :global(.adw-row:disabled > .sym) { filter: none; } /* cc-list-row.c dims it for the row itself, not for its group */
</style>
