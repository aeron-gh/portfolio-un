<svelte:options css="injected" />

<script lang="ts">
  // The Files & Links page of an app: handler-page in cc-applications-panel.blp, and the handler section of its .c.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import Toast from '../adw/Toast.svelte';
  import { TYPES } from '../open';
  import type { AppEntry } from '../registry';
  import { kindsOf, titleOf, type Kind } from './applications';
  import Group from './Group.svelte';
  import remove from './icons/edit-delete-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { app, onback }: { app: AppEntry; onback: () => void } = $props();
  const kinds = $derived(kindsOf(app.id, prefs));
  /** Those the toast can bring back. */
  let gone = $state.raw<string[]>([]);

  const put = (types: readonly string[], on: boolean) => updatePrefs({ apps: { ...prefs.apps, ...Object.fromEntries(types.map((t) => [`${app.id}/${t}`, on])) } });
  function drop(type: string) {
    gone = [...gone, type];
    put([type], false);
  }
  function undo() {
    put(gone, true);
    gone = [];
  }
</script>

{#snippet rows(list: Kind[], label: string)}
  <div class="adw-boxed-list">
    {#each list as k (k.type)}
      <div class="adw-row">
        <span class="titles">{k.title}{#if k.glob}<span class="subtitle">{k.glob}</span>{/if}</span>
        <button class="adw-button flat image" aria-label={label} title={label} onclick={() => drop(k.type)}><span class="sym" style:--icon={`url(${remove})`}></span></button>
      </div>
    {/each}
  </div>
{/snippet}
{#snippet description()}<b>{titleOf(app)}</b> is used to open the following types of files and links{/snippet}

<Panel title="Files & Links" from={titleOf(app)} {onback}>
  <PreferencesPage {description}>
    {#if kinds.files.length}<Group title="File Types">{@render rows(kinds.files, 'Remove File Type')}</Group>{/if}
    {#if kinds.links.length}<Group title="Link Types">{@render rows(kinds.links, 'Remove Link Type')}</Group>{/if}
    <ButtonRow title="Reset" destructive disabled={!kinds.removed} onactivate={() => put(TYPES[app.id] ?? [], true)} />
  </PreferencesPage>
  {#if gone.length}
    {#key gone}<Toast title={gone.length === 1 ? 'Type removed' : `${gone.length} types removed`} button="Undo" onbutton={undo} ondismiss={() => (gone = [])} />{/key}
  {/if}
</Panel>
