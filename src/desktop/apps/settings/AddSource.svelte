<svelte:options css="injected" />

<script lang="ts" module>
  import { LANGUAGES, LAYOUTS } from './layouts';

  const listed = new Set(LANGUAGES.flatMap((l) => l.ids));
  /** The layouts of no installed language are all under "Other", which answers no search by its own name. */
  const ALL = [...LANGUAGES, { name: 'Other', ids: [...LAYOUTS.keys()].filter((id) => !listed.has(id)), more: true as const }];
</script>

<script lang="ts">
  // The Add Input Source window: cc-input-chooser.blp and .c.
  import { tick } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import back from '../adw/assets/go-previous-symbolic.svg?url';
  import Dialog from '../adw/Dialog.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import { icon } from '../icons';
  import more from './icons/view-more-symbolic.svg?url';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onadd, onclose }: { onadd: (id: string) => void; onclose: () => void } = $props();
  let all = $state(false);
  let query = $state('');
  let language = $state.raw<(typeof ALL)[number] | null>(null);
  /** The row of the sources that is selected: the way back at first. */
  let chosen = $state('back');
  let list = $state<HTMLElement>();

  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const words = $derived(plain(query).trim().split(/\s+/).filter(Boolean));
  const has = (text: string) => words.every((w) => plain(text).includes(w));
  const named = (l: (typeof ALL)[number]) => !words.length || (l.name !== 'Other' && has(l.name));
  const languages = $derived(ALL.filter((l) => (all || !l.more) && (named(l) || l.ids.some((id) => has(LAYOUTS.get(id)!)))));
  const sources = $derived(language?.ids.filter((id) => named(language!) || has(LAYOUTS.get(id)!)) ?? []);
  const ready = $derived(chosen !== 'back' && sources.includes(chosen));

  const accept = () => ready && (onadd(chosen), onclose());
  async function show(l: typeof language) {
    [language, chosen] = [l, 'back'];
    await tick();
    list?.querySelector('button')?.focus();
  }
  async function showAll() {
    all = true;
    await tick();
    list!.closest('.sheet')!.querySelector('input')!.focus();
  }
  function searchKeys(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !query) return; // with nothing typed it closes the window
    e.preventDefault();
    e.stopPropagation();
    query = '';
  }
  function move(e: KeyboardEvent) {
    const to = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const rows = [...list!.querySelectorAll<HTMLElement>('[data-row]')];
    const next = rows[rows.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-row]')!) + to];
    if (!to || !next) return;
    e.preventDefault();
    next.focus();
    if (language) chosen = next.dataset.row!; // the selection goes with the keys
  }
</script>

{#snippet start()}<button class="adw-button text" data-first onclick={onclose}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" disabled={!ready} onclick={accept}>Add</button>{/snippet}
{#snippet bar()}
  {#if all}<div class="search" transition:slide={{ duration: prefersReducedMotion.current ? 0 : 250 }}><SearchEntry chars={20} placeholder="Search languages and countries" bind:value={query} onkeydown={searchKeys} /></div>{/if}
{/snippet}

<Dialog title="Add Input Source" width={420} height={448} {start} {end} {bar} {onclose}>
  <PreferencesPage>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="adw-boxed-list" bind:this={list} onkeydown={move}>
      {#if language}
        <button class="adw-row activatable" class:selected={chosen === 'back'} data-row="back" onclick={() => show(null)}>
          <span class="sym" style:--icon={`url(${back})`}></span><span class="name middle dim">{language.name}</span>
        </button>
        {#each sources as id (id)}
          <div class="adw-row activatable source" class:selected={chosen === id}>
            <button class="pick" data-row={id} aria-pressed={chosen === id} onclick={(e) => (e.detail ? (chosen = id) : ((chosen = id), accept()))} ondblclick={accept}><span class="name">{LAYOUTS.get(id)}</span></button>
            <!-- ponytail: it opens another program, Tecla, which is not built -->
            <button class="adw-button flat image" aria-label="View Keyboard Layout" title="View Keyboard Layout"><span class="sym" style:--icon={`url(${icon('view-reveal-symbolic')})`}></span></button>
          </div>
        {/each}
      {:else}
        {#each languages as l (l.name)}
          <button class="adw-row activatable" data-row={l.name} onclick={() => show(l)}><span class="name middle">{l.name}</span></button>
        {:else}
          <div class="none">No input sources found</div>
        {/each}
        {#if !all}<button class="adw-row activatable" data-row="more" aria-label="More…" title="More…" onclick={showAll}><span class="sym middle" style:--icon={`url(${more})`}></span></button>{/if}
      {/if}
    </div>
  </PreferencesPage>
</Dialog>

<style>
  .search { flex: 1; display: grid; margin: 3px 6px; }
  .adw-row { gap: 0; min-height: 35px; padding: 2px; scroll-margin: 24px; }
  .adw-row:last-child { min-height: 34px; }
  .adw-row[data-row='more'] { min-height: 32px; }
  .source { min-height: 39px; }
  .source:last-child { min-height: 38px; }
  .name { flex: 1; min-width: 0; margin: 0 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .middle { margin-inline: auto; text-align: center; }
  .dim, .none { opacity: .55; }
  .none { padding: 8px 22px; text-align: center; }
  .pick { flex: 1; display: flex; align-self: stretch; align-items: center; min-width: 0; text-align: left; outline: none; }
  .selected, .selected:hover { background-color: color-mix(in srgb, var(--accent) 25%, transparent) !important; }
</style>
