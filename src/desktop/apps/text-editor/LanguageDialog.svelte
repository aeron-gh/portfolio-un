<script lang="ts">
  import { icon } from '../../icons';
  import Dialog from '../adw/Dialog.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { LANGUAGES, languageName } from './languages';

  // EditorLanguageDialog (editor-language-dialog.ui/.c): recent document types, then every other one.
  // A pick moves the tick and the dialog stays open, as the window's handler only saves the choice.
  let { language = $bindable(), recent, onclose }: { language: string | null; recent: string[]; onclose: () => void } = $props();

  type Row = { id: string | null; name: string };
  // Built once, as constructed() does: Plain Text heads the other types.
  const top: Row[] = recent.map((id) => ({ id, name: languageName(id) }));
  const rest: Row[] = [{ id: null, name: 'Plain Text' }, ...LANGUAGES.filter((l) => !recent.includes(l.id))];

  let query = $state('');
  let scroller = $state<HTMLElement>();
  // editor_language_dialog_filter: a lowercased "*text*" glob, spaces as *, on the id or the name.
  const parts = $derived(query.toLowerCase().split(' '));
  function glob(s: string) {
    let at = 0;
    for (const p of parts) {
      const i = s.indexOf(p, at);
      if (i < 0) return false;
      at = i + p.length;
    }
    return true;
  }
  const matches = (r: Row) => glob(r.id ?? 'plaintext') || glob(r.name.toLowerCase());
  const shownTop = $derived(top.filter(matches));
  const shownRest = $derived(rest.filter(matches));

  /** entry_activate_cb: Enter picks the first row left in the main list. */
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && shownRest[0]) language = shownRest[0].id;
  }
</script>

{#snippet row(r: Row)}
  <button class="adw-row activatable lang" aria-current={r.id === language} onclick={() => (language = r.id)}>
    <span class="titles">{r.name}</span>
    {#if r.id === language}<span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}
  </button>
{/snippet}

<!-- The list is taller than any window, so the dialog opens at full height and keeps it. -->
<Dialog title="Document Type" width={350} height={51 * LANGUAGES.length} {onclose}>
  {#snippet bar()}
    <SearchEntry chars={20} bind:value={query} {onkeydown} />
  {/snippet}
  <div class="content">
    <div class="scroll" bind:this={scroller}>
      {#if shownTop.length || shownRest.length}
        <div class="page adw-clamp">
          {#if shownTop.length}<div class="adw-boxed-list">{#each shownTop as r (r.id)}{@render row(r)}{/each}</div>{/if}
          {#if shownRest.length}
            <section class="adw-group">
              {#if top.length}<h3 class="heading">Other Document Types</h3>{/if}
              <div class="adw-boxed-list">{#each shownRest as r (r.id)}{@render row(r)}{/each}</div>
            </section>
          {/if}
        </div>
      {:else}
        <StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
      {/if}
    </div>
    <Scrollbar target={scroller} />
  </div>
</Dialog>

<style>
  .content { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroll { flex: 1; display: flex; flex-direction: column; overflow-y: auto; scrollbar-width: none; container-type: inline-size; }
  .page { display: flex; flex-direction: column; gap: 24px; padding-block: 24px; }
  /* style.css: .language-dialog row has no padding, so rows are 50px and a 1px line. */
  .lang, .lang:last-child { min-height: 51px; padding: 0 12px; }
</style>
