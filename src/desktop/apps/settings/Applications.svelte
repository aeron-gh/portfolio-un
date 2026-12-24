<svelte:options css="injected" />

<script lang="ts">
  // The Apps page: cc-applications-panel.blp and .c, with its rows (cc-applications-row.blp).
  import { dockArt } from '../../shell/dock-art';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { icon } from '../icons';
  import { availableApps, type AppEntry } from '../registry';
  import { found, listed, titleOf } from './applications';
  import AppPage from './AppPage.svelte';
  import DefaultApps from './DefaultApps.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const all = listed(availableApps());
  let query = $state('');
  let app = $state.raw<AppEntry | null>(null);
  let defaults = $state(false);
  const shown = $derived(found(all, query));

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && shown.length) {
      e.preventDefault(); // or this press clicks the new page's back button, which gets the focus
      app = shown[0];
    } else if (e.key !== 'Escape') return;
    query = '';
  }
</script>

<Panel title="Apps" covered={!!app || defaults} tight>
  <div class="searchbar"><SearchEntry chars={20} placeholder="Search apps" bind:value={query} {onkeydown} /></div>
  {#if shown.length}
    <PreferencesPage>
      <div class="adw-boxed-list">
        <ListRow title="Default Apps" subtitle="Set which apps open links, files, and media" onactivate={() => (defaults = true)} />
      </div>
      <div class="adw-boxed-list">
        {#each shown as a (a.id)}
          <ListRow title={titleOf(a)} onactivate={() => (app = a)}>
            {#snippet prefix()}<img src={dockArt(a.icon, 32) ?? icon(a.icon)} alt="" width="32" height="32" draggable="false" />{/snippet}
          </ListRow>
        {/each}
      </div>
    </PreferencesPage>
  {:else}
    <StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
  {/if}
</Panel>

{#if app}<AppPage {app} onback={() => (app = null)} />{/if}
{#if defaults}<DefaultApps onback={() => (defaults = false)} />{/if}

<style>
  /* searchbar > revealer > box, with an AdwClamp of 400px in it. */
  .searchbar { flex: none; display: grid; width: min(400px, 100% - 24px); margin: 0 auto 3px; padding: 3px 0; }
</style>
