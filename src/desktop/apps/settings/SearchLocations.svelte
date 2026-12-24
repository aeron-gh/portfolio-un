<svelte:options css="injected" />

<script lang="ts">
  // The Search Locations page: cc-search-locations-page.blp and .c.
  import { fs, fsState } from '../../fs/fs.svelte';
  import { choose } from '../../shell/file-chooser';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { useWindow } from '../../wm/window-context';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { openLocation, prefs as files } from '../files/session.svelte';
  import remove from './icons/edit-delete-symbolic.svg?url';
  import open from './icons/folder-open-symbolic.svg?url';
  import plus from './icons/list-add-symbolic.svg?url';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { locations, paths, put, type Location } from './search-locations';

  let { onback }: { onback: () => void } = $props();
  const w = useWindow();
  const folders = $derived({ deep: paths(prefs.searchFolders), single: paths(prefs.searchSingles) });
  const lists = $derived(locations(folders, files.bookmarks));

  function set(place: Pick<Location, 'path' | 'single'>, on: boolean) {
    const { deep, single } = put(folders, place, on);
    updatePrefs({ searchFolders: deep.join('\n'), searchSingles: single.join('\n') });
  }
  const subtitle = (l: Location) => {
    void fsState.version;
    return !fs().exists(l.path) ? 'Location not found' : l.single ? 'Subfolders must be manually added for this location' : undefined;
  };
  async function add() {
    const picked = await choose(w.win.id, { mode: 'open-folder', title: 'Select Location' });
    if (picked) set({ path: picked.paths[0], single: false }, true);
  }
</script>

{#snippet switches(list: Location[])}
  <div class="adw-boxed-list">
    {#each list as l (l.path)}<SwitchRow title={l.name} subtitle={subtitle(l)} checked={l.on} onchange={(on) => set(l, on)} />{/each}
  </div>
{/snippet}

<Panel title="Search Locations" from="Search" {onback}>
  <PreferencesPage description="Filesystem locations which are searched by system apps, such as Files">
    <Group title="Default Locations">{@render switches(lists.defaults)}</Group>
    {#if lists.marked.length}<Group title="Bookmarked Locations">{@render switches(lists.marked)}</Group>{/if}
    <Group title="Custom Locations">
      <div class="adw-boxed-list">
        {#each lists.custom as l (l.path)}
          <div class="adw-row">
            <span class="titles">{l.name}{#if subtitle(l)}<span class="subtitle">{subtitle(l)}</span>{/if}</span>
            <button class="adw-button flat image" aria-label="Open Folder" title="Open Folder" onclick={() => fs().exists(l.path) && void openLocation(l.path)}><span class="sym" style:--icon={`url(${open})`}></span></button>
            <button class="adw-button flat image" aria-label="Remove Folder" title="Remove Folder" onclick={() => set(l, false)}><span class="sym" style:--icon={`url(${remove})`}></span></button>
          </div>
        {/each}
        <button class="adw-row activatable add" onclick={add}><span class="sym" style:--icon={`url(${plus})`}></span>Add Location</button>
      </div>
    </Group>
  </PreferencesPage>
</Panel>

<style>
  .add { justify-content: center; min-height: 44px; font-weight: bold; }
</style>
