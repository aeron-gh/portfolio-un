<svelte:options css="injected" />

<script lang="ts">
  // The Keyboard Shortcuts window: cc-keyboard-shortcut-dialog.blp and .c, cc-keyboard-shortcut-row.blp.
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import Dialog from '../adw/Dialog.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { icon } from '../icons';
  import Group from './Group.svelte';
  import keyboard from './icons/input-keyboard-symbolic.svg?url';
  import plus from './icons/list-add-symbolic.svg?url';
  import { answers, customs, labelOf, reset, resetAll, sections, type Shortcut } from './keybindings';
  import PreferencesPage from './PreferencesPage.svelte';
  import ShortcutEditor from './ShortcutEditor.svelte';

  const CUSTOM = 'Custom Shortcuts';
  let { onclose }: { onclose: () => void } = $props();
  let query = $state('');
  let open = $state<string | null>(null);
  let editing = $state.raw<{ item: Shortcut | null } | null>(null);
  let asking = $state(false);

  const all = $derived([...sections(prefs), { title: CUSTOM, items: customs(prefs) }]);
  const found = $derived(all.map((s) => ({ ...s, items: s.items.filter((x) => answers(x, query)) })).filter((s) => s.items.length));
  const count = (items: Shortcut[]) => items.filter((x) => x.changed).length;
  const save = ({ keys, customKeys }: typeof prefs | ReturnType<typeof reset>) => updatePrefs({ keys, customKeys });

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !query) return; // stop-search: with nothing typed it closes the window
    e.preventDefault();
    e.stopPropagation();
    query = '';
  }
</script>

{#snippet rows(items: Shortcut[])}
  {#each items as item (item.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="adw-row activatable" data-shortcut={item.id} onclick={(e) => !(e.target as Element).closest('.clear') && (editing = { item })}>
      <button class="titles">{item.title}</button>
      <span class="key" class:changed={item.changed}>{labelOf(item.key)}</span>
      <span class="clear">
        {#if item.changed}
          <button class="adw-button flat circular" aria-label="Reset Shortcut" title="Reset Shortcut" transition:slide={{ axis: 'x', duration: prefersReducedMotion.current ? 0 : 250 }} onclick={() => save(reset(prefs, item.id))}>
            <span class="sym" style:--icon={`url(${icon('edit-clear-symbolic')})`}></span>
          </button>
        {/if}
      </span>
      <span class="sym pencil" style:--icon={`url(${icon('document-edit-symbolic')})`}></span>
    </div>
  {/each}
{/snippet}

{#snippet bar()}<div class="search"><SearchEntry chars={10} placeholder="Search shortcuts" bind:value={query} {onkeydown} /></div>{/snippet}

{#snippet content()}
  {@const items = all.find((s) => s.title === open)?.items ?? []}
  {#if open === CUSTOM && !items.length}
    <StatusPage icon={keyboard} title="Add Custom Shortcuts" description="Set up custom shortcuts for launching apps, running scripts, and more">
      <button class="adw-button text pill suggested" onclick={() => (editing = { item: null })}>Add Shortcut…</button>
    </StatusPage>
  {:else}
    <PreferencesPage>
      <div class="adw-boxed-list">
        {@render rows(items)}
        {#if open === CUSTOM}
          <button class="adw-row activatable add" onclick={() => (editing = { item: null })}><span class="sym" style:--icon={`url(${plus})`}></span>Add Shortcut</button>
        {/if}
      </div>
    </PreferencesPage>
  {/if}
{/snippet}

<Dialog title="Keyboard Shortcuts" width={600} height={540} {bar} page={open === null ? null : { title: open, content, onback: () => (open = null) }} {onclose}>
  {#if !query.trim()}
    <PreferencesPage>
      <div class="adw-boxed-list">
        {#each all as s (s.title)}
          {@const n = count(s.items)}
          <ListRow title={s.title} value={n ? `${n} modified` : undefined} onactivate={() => (open = s.title)} />
        {/each}
      </div>
      <div class="adw-boxed-list">
        <SwitchRow title="Activities Overview Shortcut" subtitle="Use the Super key to open the overview" checked={prefs.overlayKey} onchange={(overlayKey) => updatePrefs({ overlayKey })} />
      </div>
      <ButtonRow title="Reset All…" destructive onactivate={() => (asking = true)} />
    </PreferencesPage>
  {:else if found.length}
    <PreferencesPage>
      {#each found as s (s.title)}
        <Group title={s.title}><div class="adw-boxed-list">{@render rows(s.items)}</div></Group>
      {/each}
    </PreferencesPage>
  {:else}
    <StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
  {/if}
</Dialog>

{#if editing}<ShortcutEditor item={editing.item} onclose={() => (editing = null)} />{/if}
{#if asking}
  <AlertDialog
    heading="Reset All Shortcuts?"
    body="All changes to keyboard shortcuts will be lost"
    responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'reset_all', label: 'Reset All', appearance: 'destructive' }]}
    onresponse={(id) => {
      asking = false;
      if (id === 'reset_all') save(resetAll(prefs));
    }}
  />
{/if}

<style>
  .search { flex: 1; display: grid; max-width: 400px; margin: 0 6px; }
  .titles { text-align: left; outline: none; }
  .key { flex: none; opacity: .55; }
  .changed { font-weight: bold; }
  .clear { flex: none; display: flex; }
  .pencil { margin-left: 6px; }
  .add { justify-content: center; min-height: 44px; font-weight: bold; }
</style>
