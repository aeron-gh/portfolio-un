<svelte:options css="injected" />

<script lang="ts">
  // The window behind Media Sharing: cc-sharing-panel.c and cc-sharing-networks.c. No server runs, so it is only saved.
  import { basename } from '../../fs/vfs';
  import { choose } from '../../shell/file-chooser';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { useWindow } from '../../wm/window-context';
  import Dialog from '../adw/Dialog.svelte';
  import Switch from '../adw/Switch.svelte';
  import { bookmarkPlace } from '../files/bookmarks';
  import { sym } from '../files/icons';
  import { openLocation } from '../files/session.svelte';
  import { icon } from '../icons';
  import offline from './art/network-wireless-offline-symbolic.svg?url';
  import { share, sharing } from './connection.svelte';
  import Group from './Group.svelte';
  import remove from './icons/edit-delete-symbolic.svg?url';
  import open from './icons/folder-open-symbolic.svg?url';
  import plus from './icons/list-add-symbolic.svg?url';
  import InfoSwitchRow from './InfoSwitchRow.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { paths } from './search-locations';

  let { onclose }: { onclose: () => void } = $props();
  const w = useWindow();
  const now = $derived(sharing());
  const on = $derived(now.status === 'Active');
  const others = $derived(now.networks.filter((n) => n !== now.current));
  let folders = $state(paths(prefs.mediaFolders));

  /** With no network the service cannot start, and the switch stays off. */
  const set = (active: boolean) => now.current && share(now.current, active);
  async function add() {
    const picked = await choose(w.win.id, { mode: 'open-folder', title: 'Choose a Folder' });
    if (picked) folders.push(picked.paths[0]); // one already there is added again, as in Ubuntu
  }
  /** close-attempt: the folders count from now on. */
  function close() {
    updatePrefs({ mediaFolders: folders.join('\n') });
    onclose();
  }
</script>

{#snippet button(label: string, image: string, onclick: () => void, tip = true)}
  <button class="adw-button flat image" aria-label={label} title={tip ? label : undefined} {onclick}><span class="sym" style:--icon={`url(${image})`}></span></button>
{/snippet}

<Dialog title="Media Sharing" width={360} hold onclose={close}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <InfoSwitchRow first title="Media Sharing" info="Media sharing allows streaming pictures, music and video to DLNA enabled devices on the current network." checked={on} onchange={set} />
    </div>
    <Group title="Folders">
      <div class="adw-boxed-list">
        {#each folders as path, i}
          <div class="adw-row">
            <span class="sym prefix" style:--icon={`url(${sym(bookmarkPlace({ path }).icon)})`}></span>
            <span class="titles">{basename(path)}</span>
            {@render button('Open Folder', open, () => void openLocation(path))}
            {@render button('Remove Folder', remove, () => folders.splice(i, 1))}
          </div>
        {/each}
        <button class="adw-row activatable add" onclick={add}><span class="sym" style:--icon={`url(${plus})`}></span>Add Folder</button>
      </div>
    </Group>
    <Group title="Networks">
      <div class="adw-boxed-list">
        {#if now.current}
          <button class="adw-row activatable" role="switch" aria-checked={on} aria-label={now.current} onclick={() => set(!on)}>
            <span class="sym prefix" style:--icon={`url(${icon('network-wireless-signal-excellent-symbolic')})`}></span>
            <span class="titles">{now.current}</span>
            <Switch checked={on} />
          </button>
        {/if}
        {#each others as name (name)}
          <div class="adw-row">
            <span class="sym prefix" style:--icon={`url(${offline})`}></span>
            <span class="titles">{name}</span>
            {@render button('Remove', remove, () => share(name, false), false)}
          </div>
        {/each}
        {#if !now.current && !others.length}<div class="none">No networks selected for sharing</div>{/if}
      </div>
    </Group>
  </PreferencesPage>
</Dialog>

<style>
  .prefix { margin-right: 6px; } /* 12px, with the row's gap */
  .add { justify-content: center; min-height: 44px; font-weight: bold; }
  .none { padding: 2px; line-height: 18px; text-align: center; color: color-mix(in srgb, currentColor 55%, transparent); }
</style>
