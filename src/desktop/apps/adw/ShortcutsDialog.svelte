<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import Dialog from './Dialog.svelte';
  import Scrollbar from './Scrollbar.svelte';
  import SearchEntry from './SearchEntry.svelte';
  import StatusPage from './StatusPage.svelte';

  // AdwShortcutsDialog (libadwaita 1.9): sections of shortcuts, and one list of matches while searching.
  let { sections, onclose }: { sections: { title: string; items: [title: string, accel: string][] }[]; onclose: () => void } = $props();

  let query = $state('');
  let scroller = $state<HTMLElement>();
  const found = $derived(sections.flatMap((s) => s.items).filter(([title]) => title.toLowerCase().includes(query.toLowerCase())));

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !query) return; // stop_search_cb: the first Esc leaves the search
    e.preventDefault();
    e.stopPropagation();
    query = '';
  }
</script>

{#snippet list(items: [string, string][])}
  <div class="adw-boxed-list">
    {#each items as [title, accel] (title)}
      <div class="adw-row">
        <span class="titles">{title}</span>
        <!-- An arrow comes from a taller font, which makes its keys 4px higher. -->
        <span class="keys" class:tall={accel.includes('←')}>{#each accel.split('+') as key (key)}<kbd>{key}</kbd>{/each}</span>
      </div>
    {/each}
  </div>
{/snippet}

<Dialog title="Keyboard Shortcuts" width={600} {onclose}>
  {#snippet header()}
    <span class="search"><SearchEntry chars={10} placeholder="Search shortcuts" bind:value={query} {onkeydown} /></span>
  {/snippet}
  {#if query && !found.length}
    <StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
  {:else}
    <div class="body">
      <div class="scroller" bind:this={scroller}>
        <div class="adw-clamp page">
          {#if query}{@render list(found)}{:else}
            {#each sections as s (s.title)}
              <div class="adw-group"><h3 class="heading">{s.title}</h3>{@render list(s.items)}</div>
            {/each}
          {/if}
        </div>
      </div>
      <Scrollbar target={scroller} />
    </div>
  {/if}
</Dialog>

<style>
  .search { display: grid; width: min(400px, 100cqw - 94px); font-weight: normal; } /* AdwClamp maximum-size 400 */
  .body { position: relative; flex: 0 1 auto; min-height: 0; display: flex; }
  .scroller { flex: 1; min-width: 0; overflow: hidden auto; scrollbar-width: none; }
  .page { display: flex; flex-direction: column; gap: 24px; padding-block: 24px; }
  .adw-row { padding-inline: 12px; }
  .keys { display: flex; gap: 6px; }
  /* shortcut-label .keycap */
  kbd {
    min-width: 32px; padding: 6px; border-radius: 6px; font: inherit; line-height: 18px; text-align: center;
    background: color-mix(in srgb, currentColor 10%, transparent); box-shadow: inset 0 -2px var(--adw-card-shade);
  }
  .tall kbd { padding-block: 8px; }
</style>
