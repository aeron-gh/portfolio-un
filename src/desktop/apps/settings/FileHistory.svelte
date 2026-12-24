<svelte:options css="injected" />

<script lang="ts">
  // The File History & Trash page: cc-usage-page.blp and .c.
  import { fs } from '../../fs/fs.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { tidyTrash } from '../files/housekeeping';
  import { emptyTrash } from '../files/operations';
  import { writeRecents } from '../files/session.svelte';
  import Group from './Group.svelte';
  import NumberRow from './NumberRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { days } from './texts';

  let { onback }: { onback: () => void } = $props();
  const inDays = (values: number[]): [number, string][] => values.map((n) => [n, days(n)]);

  const ALERTS = {
    history: { heading: 'Clear File History?', body: 'After clearing, lists of recently used files will appear empty.', yes: 'Clear History', run: () => writeRecents([]) },
    trash: { heading: 'Empty all items from Trash?', body: 'All items in the Trash will be permanently deleted.', yes: 'Empty Trash', run: () => emptyTrash(fs()) },
    // ponytail: no program here leaves temporary files
    temporary: { heading: 'Delete all the temporary files?', body: 'All the temporary files will be permanently deleted.', yes: 'Purge Temporary Files', run: () => {} },
  };
  let asking = $state<keyof typeof ALERTS | null>(null);
  function set(change: Parameters<typeof updatePrefs>[0]) {
    updatePrefs(change);
    tidyTrash();
  }
</script>

{#snippet dialogs()}
  {#if asking}
    {@const { heading, body, yes, run } = ALERTS[asking]}
    <AlertDialog {heading} {body} responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'yes', label: yes, appearance: 'destructive' }]} onresponse={(id) => (id === 'yes' && run(), (asking = null))} />
  {/if}
{/snippet}

<Panel title="File History & Trash" from="Privacy & Security" {onback} {dialogs}>
  <PreferencesPage>
    <Group title="File History" description="File history keeps a record of files that you have used. This information is shared between apps, and makes it easier to find files that you might want to use.">
      <div class="adw-boxed-list">
        <SwitchRow title="File History" checked={prefs.fileHistory} onchange={(fileHistory) => updatePrefs({ fileHistory })} />
        <NumberRow title="File History Duration" choices={[...inDays([1, 7, 30]), [-1, 'Forever']]} value={prefs.fileHistoryDays} onchange={(fileHistoryDays) => updatePrefs({ fileHistoryDays })} />
      </div>
    </Group>
    <ButtonRow title="Clear History…" destructive onactivate={() => (asking = 'history')} />
    <Group title="Trash & Temporary Files" description="Trash and temporary files can sometimes include personal or sensitive information. Automatically deleting them can help to protect privacy.">
      <div class="adw-boxed-list">
        <SwitchRow title="Automatically Empty Trash" checked={prefs.emptyTrash} onchange={(emptyTrash) => set({ emptyTrash })} />
        <SwitchRow title="Automatically Delete Temporary Files" checked={prefs.deleteTemporary} onchange={(deleteTemporary) => updatePrefs({ deleteTemporary })} />
        <NumberRow title="Automatic Deletion Period" choices={[[0, '1 hour'], ...inDays([1, 2, 3, 4, 5, 6, 7, 14, 30])]} value={prefs.deleteAfter} onchange={(deleteAfter) => set({ deleteAfter })} />
      </div>
    </Group>
    <div class="buttons">
      <ButtonRow title="Empty Trash…" destructive onactivate={() => (asking = 'trash')} />
      <ButtonRow title="Delete Temporary Files…" destructive onactivate={() => (asking = 'temporary')} />
    </div>
  </PreferencesPage>
</Panel>

<style>
  .buttons { display: grid; gap: 12px; }
</style>
