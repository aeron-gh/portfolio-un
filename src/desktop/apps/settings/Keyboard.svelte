<svelte:options css="injected" />

<script lang="ts">
  // The Keyboard page: cc-keyboard-panel.blp and .c, with its sources (cc-input-list-box.c, cc-input-row.blp).
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu from '../adw/PopoverMenu.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import AddSource from './AddSource.svelte';
  import Group from './Group.svelte';
  import plus from './icons/list-add-symbolic.svg?url';
  import handle from './icons/list-drag-handle-symbolic.svg?url';
  import more from './icons/view-more-symbolic.svg?url';
  import { byLastUse } from '../../shell/input-sources';
  import { keysOf, labelOf } from './keybindings';
  import { LAYOUTS } from './layouts';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { dragRow } from './row-drag';
  import Shortcuts from './Shortcuts.svelte';
  import { SPECIAL_KEYS, type SpecialKey } from './special-keys';
  import SpecialKeyPage from './SpecialKeyPage.svelte';

  const KEYS: SpecialKey[] = ['lv3', 'compose'];
  let special = $state<SpecialKey | null>(null);
  let dialog = $state<'add' | 'shortcuts' | null>(null);
  let menu = $state.raw<{ id: string; anchor: HTMLElement } | null>(null);
  let over = $state<string | null>(null);

  const sources = $derived(prefs.sources.split(',').filter((id) => LAYOUTS.has(id)));
  /** The order of the last use stays as it is, so the layout in use does not change. */
  const store = (ids: string[]) => updatePrefs({ sources: ids.join(','), lastSources: byLastUse(sources, prefs.lastSources.split(',')).filter((id) => ids.includes(id)).join(',') });
  /** A source takes the place another one has. */
  const move = (id: string, to: string) => store(sources.filter((x) => x !== id).toSpliced(sources.indexOf(to), 0, id));
  const switching = $derived(labelOf(keysOf(prefs, 'switch-input-source')[0]));
</script>

{#snippet dialogs()}
  {#if dialog === 'add'}<AddSource onadd={(id) => !sources.includes(id) && store([...sources, id])} onclose={() => (dialog = null)} />{/if}
  {#if dialog === 'shortcuts'}<Shortcuts onclose={() => (dialog = null)} />{/if}
{/snippet}

<Panel title="Keyboard" covered={!!special} {dialogs}>
  <PreferencesPage>
    <Group title="Input Sources" description="Includes keyboard layouts and input methods">
      <div class="adw-boxed-list">
        {#each sources as id, i (id)}
          {@const close = () => (menu = null)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="adw-row" class:over={over === id} data-source={id} onpointerdown={(e) => sources.length > 1 && dragRow(e, 'source', (at) => (over = at), (to) => move(id, to))}>
            <span class="sym handle" style:--icon={`url(${handle})`}></span>
            <span class="titles">{LAYOUTS.get(id)}</span>
            <button class="adw-button flat image" aria-label="View More" title="View More" aria-haspopup="menu" aria-expanded={menu?.id === id} onclick={(e) => (menu = { id, anchor: e.currentTarget })}>
              <span class="sym" style:--icon={`url(${more})`}></span>
            </button>
          </div>
          {#if menu?.id === id}
            <Popover anchor={menu.anchor} label="View More" menu onclose={close}>
              <PopoverMenu
                onclose={close}
                sections={[
                  [
                    { label: 'Move Up', disabled: i === 0, onactivate: () => move(id, sources[i - 1]) },
                    { label: 'Move Down', disabled: i === sources.length - 1, onactivate: () => move(id, sources[i + 1]) },
                  ],
                  // ponytail: this opens another program, Tecla, which is not built
                  [{ label: 'View Keyboard Layout' }],
                  ...(sources.length > 1 ? [[{ label: 'Remove', onactivate: () => store(sources.filter((x) => x !== id)) }]] : []),
                ]}
              />
            </Popover>
          {/if}
        {/each}
        <button class="adw-row activatable add" onclick={() => (dialog = 'add')}><span class="sym" style:--icon={`url(${plus})`}></span>Add Input Source</button>
      </div>
    </Group>
    <Group title="Input Source Switching" description={`Input sources can be switched using the ${switching} keyboard shortcut.\nThis can be changed in the keyboard shortcut settings.`}>
      <div class="adw-boxed-list" role="radiogroup" aria-label="Input Source Switching">
        <RadioRow title="Use the same source for all windows" checked={!prefs.sourcePerWindow} onselect={() => updatePrefs({ sourcePerWindow: false })} />
        <RadioRow title="Switch input sources individually for each window" checked={prefs.sourcePerWindow} onselect={() => updatePrefs({ sourcePerWindow: true })} />
      </div>
    </Group>
    <Group title="Special Character Entry" description="Methods for entering symbols and letter variants using the keyboard">
      <div class="adw-boxed-list">
        {#each KEYS as key (key)}
          <ListRow title={SPECIAL_KEYS[key].title} value={SPECIAL_KEYS[key].options[prefs[key]] ?? SPECIAL_KEYS[key].unset} onactivate={() => (special = key)} />
        {/each}
      </div>
    </Group>
    <Group title="Keyboard Shortcuts">
      <div class="adw-boxed-list">
        <ListRow title="View and Customize Shortcuts" onactivate={() => (dialog = 'shortcuts')} />
      </div>
    </Group>
  </PreferencesPage>
</Panel>

{#if special}<SpecialKeyPage which={special} onback={() => (special = null)} />{/if}

<style>
  .handle { margin-right: 6px; opacity: .4; }
  .over { box-shadow: inset 0 0 0 1px var(--accent); }
  .add { justify-content: center; min-height: 44px; font-weight: bold; }
</style>
