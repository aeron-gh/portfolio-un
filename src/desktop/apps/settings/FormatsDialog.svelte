<svelte:options css="injected" />

<script lang="ts">
  // The Formats window: cc-format-chooser.blp, cc-format-preview.blp and their .c files.
  import Dialog from '../adw/Dialog.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { icon } from '../icons';
  import { COMMON, examples, localeOf, LOCALES, matchesLocale } from './locales';
  import PreferencesPage from './PreferencesPage.svelte';

  let { formats, now, zone, onpick, onclose }: { formats: string; now: Date; /** What %Z prints. */ zone: string; onpick: (id: string) => void; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let chosen = $state(formats);
  let query = $state('');
  let width = $state(768);
  /** In a narrow window the examples cover the list, for the country whose eye was clicked. */
  let previewed = $state<string | null>(null);
  const narrow = $derived(width <= 550);
  const found = $derived(LOCALES.filter((l) => matchesLocale(l, query)));
  const shown = $derived(localeOf((narrow && previewed) || chosen));

  const accept = () => (onpick(chosen), onclose());
  const pick = (id: string) => (id === chosen ? accept() : (chosen = id));
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !query) return;
    e.preventDefault();
    e.stopPropagation();
    query = '';
  }
</script>

{#snippet start()}<button class="adw-button text" onclick={onclose}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested wide" onclick={accept}>Select</button>{/snippet}
{#snippet list(locales: typeof LOCALES)}
  <div class="adw-boxed-list">
    {#each locales as l (l.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="format" onclick={() => pick(l.id)}>
        <button aria-pressed={l.id === chosen} onclick={(e) => (e.stopPropagation(), pick(l.id))}>{l.country}</button>
        {#if l.id === chosen}<span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}
        {#if narrow}
          <button class="adw-button flat image eye" aria-label="Preview" title="Preview" onclick={(e) => (e.stopPropagation(), (previewed = l.id))}><span class="sym" style:--icon={`url(${icon('view-reveal-symbolic')})`}></span></button>
        {/if}
      </div>
    {/each}
  </div>
{/snippet}

<Dialog title="Formats" width={768} height={600} raised {start} {end} {onclose}>
  <div class="split" bind:clientWidth={width}>
    <div class="list" inert={narrow && !!previewed}>
      <div class="search"><SearchEntry chars={20} placeholder="Search locales" bind:value={query} {onkeydown} /></div>
      {#if found.length}
        <PreferencesPage>
          {#if !query.trim()}
            <div class="adw-group"><h2 class="heading">Common Formats</h2>{@render list(LOCALES.filter((l) => COMMON.includes(l.id)))}</div>
            <div class="adw-group"><h2 class="heading">All Formats</h2>{@render list(found)}</div>
          {:else}{@render list(found)}{/if}
        </PreferencesPage>
      {:else}<StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />{/if}
    </div>
    {#if !narrow || previewed}
      <div class="preview" class:over={narrow}>
        <PreferencesPage>
          <div class="name">
            <h2>{shown.country}</h2>
            {#if narrow}<button class="adw-button flat circular" aria-label="Close Preview" title="Close Preview" onclick={() => (previewed = null)}><span class="sym" style:--icon={`url(${icon('window-close-symbolic')})`}></span></button>{/if}
          </div>
          <div class="examples">
            {#each examples(shown, now, zone) as [title, text] (title)}<div class="adw-row property"><span class="titles"><span>{title}</span><span class="subtitle">{text}</span></span></div>{/each}
          </div>
        </PreferencesPage>
      </div>
    {/if}
  </div>
</Dialog>

<style>
  .wide { letter-spacing: .33px; } /* as wide as GTK sets it */
  .split { position: relative; flex: 1; min-height: 0; display: flex; overflow: hidden; }
  .list { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .search { flex: none; display: grid; width: min(400px, 100% - 24px); margin: 12px auto; }
  .format { display: flex; align-items: center; gap: 12px; min-height: 47px; padding: 2px 11px; border-bottom: 1px solid var(--adw-card-shade); }
  .format:last-child { min-height: 46px; border-bottom: 0; border-radius: 0 0 12px 12px; }
  .format:first-child { border-radius: 12px 12px 0 0; }
  .format:only-child { border-radius: 12px; }
  .format:hover { background: color-mix(in srgb, currentColor 3%, transparent); }
  .format:active { background: color-mix(in srgb, currentColor 8%, transparent); }
  :global(:root[data-focus-ring]) .format:has(button:first-child:focus) { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
  .format > button:first-child { outline: none; }
  .eye { margin-left: auto; }
  .preview { flex: none; width: 324px; display: flex; background: var(--adw-sidebar-bg); box-shadow: inset 1px 0 var(--adw-sidebar-border); }
  .over { position: absolute; inset: 0 0 0 auto; z-index: 1; width: min(324px, 100%); }
  .name { display: flex; align-items: center; }
  h2:not(.heading) { flex: 1; margin: 0; text-align: center; font-size: 118%; font-weight: bold; line-height: 21px; }
  .examples .titles > :first-child { font-size: inherit; }
  .examples .titles > * { line-height: 18px; }
  .examples .adw-row { height: 55px; border: 0; border-radius: 12px; }
</style>
