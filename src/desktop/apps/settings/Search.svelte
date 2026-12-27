<svelte:options css="injected" />

<script lang="ts">
  // The Search page: cc-search-panel.blp and .c, with its rows (cc-search-panel-row.blp and .c).
  import { untrack } from 'svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { isOff, moved, ordered, switched } from '../../system/search-providers';
  import ListRow from '../adw/ListRow.svelte';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu from '../adw/PopoverMenu.svelte';
  import Switch from '../adw/Switch.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { fileIcon } from '../files/icons';
  import { icon } from '../icons';
  import { appById, type AppId } from '../registry';
  import Group from './Group.svelte';
  import handle from './icons/list-drag-handle-symbolic.svg?url';
  import more from './icons/view-more-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { dragRow } from './row-drag';
  import SearchLocations from './SearchLocations.svelte';

  let { open }: { /** Files asked for Search Locations. */ open?: { id: string } } = $props();
  let locations = $state(untrack(() => !!open));
  $effect(() => {
    if (open) locations = true;
  });
  let menu = $state.raw<{ id: AppId; anchor: HTMLElement } | null>(null);
  let over = $state<AppId | null>(null);
  const ids = $derived(ordered(prefs.searchOrder));
  const off = $derived(!prefs.appSearch);

  const move = (id: AppId, to: AppId) => updatePrefs({ searchOrder: moved(ids, id, to).join(',') });
  const turn = (id: AppId) => updatePrefs({ searchOff: switched(prefs.searchOff, id, isOff(prefs.searchOff, id)) });
</script>

<Panel title="Search" covered={locations}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="App Search" subtitle="Include app-provided search results" checked={prefs.appSearch} onchange={(appSearch) => updatePrefs({ appSearch })} />
      <ListRow title="Search Locations" subtitle="Filesystem locations which are searched by system apps" onactivate={() => (locations = true)} />
    </div>
    <div class:off>
      <Group title="Search Results" description="Results are displayed according to the list order">
        <div class="adw-boxed-list">
          {#each ids as id, i (id)}
            {@const app = appById(id)}
            {@const on = !isOff(prefs.searchOff, id)}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="adw-row" class:activatable={!off} class:over={over === id} data-provider={id} onpointerdown={(e) => !off && dragRow(e, 'provider', (at) => (over = at as AppId), (to) => move(id, to as AppId))} onclick={(e) => !off && !(e.target as Element).closest('button') && turn(id)}>
              <span class="sym handle" style:--icon={`url(${handle})`}></span>
              <img src={id === 'files' ? fileIcon(app.icon, 32) : icon(app.icon)} alt="" width="32" height="32" draggable="false" />
              <span class="titles">{app.name}</span>
              <button class="toggle" role="switch" aria-checked={on} aria-label={app.name} disabled={off} onclick={() => turn(id)}><Switch checked={on} /></button>
              <span class="line"></span>
              <button
                class="adw-button flat image"
                aria-label="View More"
                title="View More"
                aria-haspopup="menu"
                aria-expanded={menu?.id === id}
                disabled={off}
                onclick={(e) => (menu = { id, anchor: e.currentTarget })}
              ><span class="sym" style:--icon={`url(${more})`}></span></button>
            </div>
            {#if menu?.id === id}
              {@const close = () => (menu = null)}
              <Popover anchor={menu.anchor} label="View More" menu onclose={close}>
                <PopoverMenu
                  onclose={close}
                  sections={[[
                    { label: 'Move Up', disabled: i === 0, onactivate: () => move(id, ids[i - 1]) },
                    { label: 'Move Down', disabled: i === ids.length - 1, onactivate: () => move(id, ids[i + 1]) },
                  ]]}
                />
              </Popover>
            {/if}
          {/each}
        </div>
      </Group>
    </div>
  </PreferencesPage>
</Panel>

{#if locations}<SearchLocations onback={() => (locations = false)} />{/if}

<style>
  /* label:disabled, switch:disabled: the pictures, handles and lines stay as they are. */
  .off :is(:global(.labels > *), .titles, .toggle) { filter: opacity(50%); }
  .handle { opacity: .4; }
  img { margin-right: 6px; }
  .toggle { flex: none; display: flex; border-radius: 13px; }
  :global(:root[data-focus-ring]) .toggle:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  .line { flex: none; align-self: stretch; width: 1px; margin: 12px 0; background: color-mix(in srgb, currentColor 15%, transparent); }
  .over { box-shadow: inset 0 0 0 1px var(--accent); }
</style>
