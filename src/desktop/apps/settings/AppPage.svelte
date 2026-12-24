<svelte:options css="injected" />

<script lang="ts">
  // One app's page in Apps: cc-applications-panel.blp and .c, and cc-snap-row.c for a snap's permissions.
  import { authorize } from '../../system/polkit.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { isOff, switched } from '../../system/search-providers';
  import { dockArt } from '../../shell/dock-art';
  import { launch } from '../../wm/wm.svelte';
  import Banner from '../adw/Banner.svelte';
  import InfoButton from '../adw/InfoButton.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { formatSize } from '../files/format';
  import { icon } from '../icons';
  import type { AppEntry } from '../registry';
  import AppFiles from './AppFiles.svelte';
  import AppStorage from './AppStorage.svelte';
  import { answersSearch, kindsOf, notificationId, plugsOf, sandboxed, sizeOf, titleOf, type Plug } from './applications';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { app, onback }: { app: AppEntry; onback: () => void } = $props();
  let page = $state<'files' | 'storage' | null>(null);

  const answers = $derived(answersSearch(app));
  const kinds = $derived(kindsOf(app.id, prefs));
  const types = $derived(kinds.files.length + kinds.links.length);
  const get = (key: string, otherwise = true) => prefs.apps[key] ?? otherwise;
  const set = (key: string) => (on: boolean) => updatePrefs({ apps: { ...prefs.apps, [key]: on } });
  const notify = $derived(`${notificationId(app)}/enable`);

  /** snapd wants the password. Settings waits for its answer, so the switch does not move before. */
  async function plug({ name, on }: Plug) {
    if (await authorize('interfaces')) set(`${app.id}/${name}`)(!on);
  }
</script>

<Panel title={titleOf(app)} from="Apps" covered={!!page} {onback}>
  {#if !sandboxed(app)}
    <Banner title="App is not sandboxed">
      {#snippet end()}
        <InfoButton text="App settings cannot be fully enforced for apps which are not sandboxed. These apps may use permissions which are not shown." />
      {/snippet}
    </Banner>
  {/if}
  <PreferencesPage>
    <div class="head">
      <img src={dockArt(app.icon, 96) ?? icon(app.icon)} alt="" width="96" height="96" draggable="false" />
      <h1>{titleOf(app)}</h1>
      <div class="buttons">
        {#if app.id !== 'settings'}<button class="adw-button pill suggested" onclick={() => void launch(app.id)}>Open</button>{/if}
        <!-- ponytail: opens the first page, our catalogue has no page for the snaps Ubuntu comes with -->
        {#if app.snap}<button class="adw-button pill" onclick={() => void launch('app-center')}>App Details</button>{/if}
      </div>
    </div>
    <Group title="Permissions">
      <div class="adw-boxed-list">
        {#if answers && prefs.appSearch}
          <SwitchRow title="Search" subtitle="Receive system searches and send results" checked={!isOff(prefs.searchOff, app.id)} onchange={(on) => updatePrefs({ searchOff: switched(prefs.searchOff, app.id, on) })} />
        {:else if answers}
          <div class="adw-row"><span class="titles">Search<span class="subtitle">Receive system searches and send results</span></span><span class="value">Disabled</span></div>
        {/if}
        <SwitchRow title="Notifications" subtitle="Show system notifications" checked={get(notify)} onchange={set(notify)} />
        {#if app.snap}<SwitchRow title="Run in Background" subtitle="Allow activity when the app is closed" checked={get(`${app.id}/background`)} onchange={set(`${app.id}/background`)} />{/if}
        <SwitchRow
          title="Autostart"
          subtitle="Automatically run on Startup"
          checked={get(`${app.id}/autostart`, false)}
          disabled={!!app.snap && !get(`${app.id}/background`)}
          onchange={set(`${app.id}/autostart`)}
        />
        {#each plugsOf(app.id, prefs.apps) as p (p.name)}<SwitchRow title={p.label} checked={p.on} onchange={() => void plug(p)} />{/each}
      </div>
    </Group>
    {#if app.snap}
      <Group title="General">
        <div class="adw-boxed-list">
          {#if types}<ListRow title="Files & Links" subtitle="File and link types that are opened by the app" value="{types} {types === 1 ? 'type' : 'types'}" onactivate={() => (page = 'files')} />{/if}
          <ListRow title="Storage" subtitle="Disk space being used" value={formatSize(sizeOf(app.id))} onactivate={() => (page = 'storage')} />
        </div>
      </Group>
    {/if}
  </PreferencesPage>
</Panel>

{#if page === 'files'}<AppFiles {app} onback={() => (page = null)} />
{:else if page}<AppStorage {app} onback={() => (page = null)} />{/if}

<style>
  .head { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  img { filter: drop-shadow(0 1px 12px rgb(0 0 6 / 5%)) drop-shadow(0 1px rgb(0 0 6 / 30%)); } /* .icon-dropshadow */
  h1 { margin: 0; font-size: 181%; font-weight: 800; text-align: center; } /* .title-1 */
  .buttons { display: flex; justify-content: center; gap: 18px; margin: 12px 0; } /* AdwWrapBox */
  .buttons button { min-width: 144px; } /* the size group: as wide as App Details, also where that one is hidden */
  .value { opacity: .55; }
</style>
