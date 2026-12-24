<svelte:options css="injected" />

<script lang="ts">
  // The Select Language window: cc-language-chooser.blp and .c.
  import { tick } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import Dialog from '../adw/Dialog.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import more from '../document-viewer/icons/view-more-symbolic.svg?url';
  import { icon } from '../icons';
  import { COMMON, LOCALES, matchesLocale } from './locales';

  let { language, onpick, onclose }: { language: string; onpick: (id: string) => void; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let chosen = $state(language);
  let all = $state(false);
  let query = $state('');
  let scroller = $state<HTMLElement>();
  const rows = $derived(LOCALES.filter((l) => (all ? matchesLocale(l, query) : COMMON.includes(l.id) || l.id === language)));

  const accept = () => (onpick(chosen), onclose());
  const pick = (id: string) => (id === chosen ? accept() : (chosen = id));
  async function showAll() {
    all = true;
    await tick();
    scroller!.closest('.sheet')!.querySelector('input')!.focus();
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !all) return; // sliding away, it still has the focus
    e.preventDefault();
    e.stopPropagation();
    if (query) query = '';
    else all = false;
  }
  function move(e: KeyboardEvent) {
    const to = e.key === 'ArrowDown' ? 'nextElementSibling' : e.key === 'ArrowUp' ? 'previousElementSibling' : null;
    if (!to) return;
    e.preventDefault();
    ((e.target as HTMLElement).closest('button')?.[to] as HTMLElement | null)?.focus();
  }
</script>

{#snippet start()}<button class="adw-button text" data-first onclick={onclose}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested wide" onclick={accept}>Select</button>{/snippet}

<Dialog title="Select Language" width={400} height={575} {start} {end} {onclose}>
  {#if all}<div class="search" transition:slide={{ duration: prefersReducedMotion.current ? 0 : 250 }}><SearchEntry chars={20} placeholder="Language or country" bind:value={query} {onkeydown} /></div>{/if}
  <div class="body">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scroller" bind:this={scroller} onkeydown={move}>
      {#each rows as l (l.id)}
        <button aria-pressed={l.id === chosen} onclick={() => pick(l.id)}>
          <span>English</span>
          {#if l.id === chosen}<span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}
          <span class="country">{l.country}</span>
        </button>
      {/each}
      {#if !all}<button class="more" aria-label="More…" title="More…" onclick={showAll}><span class="sym dim" style:--icon={`url(${more})`}></span></button>{/if}
    </div>
    <Scrollbar target={scroller} />
  </div>
</Dialog>

<style>
  .wide { letter-spacing: .33px; } /* as wide as GTK sets it */
  .search { flex: none; display: grid; padding: 12px; background: var(--hb-bg); border-bottom: 1px solid var(--hb-shade); }
  .body { position: relative; flex: 1; min-height: 0; display: flex; background: var(--view-bg); }
  .scroller { flex: 1; overflow: hidden auto; scrollbar-width: none; }
  button:not(:global(.adw-button)) { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 47px; padding: 0 20px; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); text-align: left; }
  button:not(:global(.adw-button)):hover { background: color-mix(in srgb, currentColor 4%, transparent); }
  button:not(:global(.adw-button)):active { background: color-mix(in srgb, currentColor 8%, transparent); }
  :global(:root[data-focus-ring]) .scroller button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .scroller .more { justify-content: center; min-height: 41px; }
  .dim { opacity: .55; }
  .country { flex: 1; text-align: right; opacity: .55; }
</style>
