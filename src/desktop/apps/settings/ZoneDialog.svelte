<svelte:options css="injected" />

<script lang="ts">
  // The Select Time Zone window: cc-tz-dialog.blp, cc-tz-row.blp and cc-tz-item.c.
  import { formatClock, inZone } from '../../system/clock';
  import { inUse } from '../../system/locale.svelte';
  import { cityOf, matchesZone, offsetText, ZONES } from '../../system/zones';
  import Dialog from '../adw/Dialog.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import SearchEntry from '../adw/SearchEntry.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { icon } from '../icons';

  let { at, clock24, onpick, onclose }: { /** The moment to show each zone's time of. */ at: number; clock24: boolean | null; onpick: (id: string) => void; onclose: () => void } = $props();
  let query = $state('');
  let scroller = $state<HTMLElement>();
  const minute = $derived(Math.floor(at / 60_000) * 60_000);
  const rows = $derived(
    ZONES.map((z) => ({ ...z, zone: z, city: cityOf(z.id), offset: offsetText(z.id, minute), time: formatClock(inZone(minute, z.id), clock24, inUse.tag, { weekday: true, date: false }).bar }))
      .sort((a, b) => a.city.localeCompare(b.city, 'en')),
  );
  const found = $derived(rows.filter((r) => matchesZone(r.zone, query)));

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && query) query = '';
    else if (e.key === 'ArrowDown') scroller?.querySelector<HTMLElement>('button')?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  function move(e: KeyboardEvent) {
    const to = e.key === 'ArrowDown' ? 'nextElementSibling' : e.key === 'ArrowUp' ? 'previousElementSibling' : null;
    if (!to) return;
    e.preventDefault();
    ((e.target as HTMLElement).closest('button')?.[to] as HTMLElement | null)?.focus();
  }
</script>

{#snippet bar()}<div class="search"><SearchEntry chars={10} placeholder="Search cities" bind:value={query} {onkeydown} /></div>{/snippet}

<Dialog title="Select Time Zone" width={400} height={540} view {bar} {onclose}>
  {#if found.length}
    <div class="body">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="scroller" bind:this={scroller} onkeydown={move}>
        {#each found as r (r.id)}
          <button onclick={() => onpick(r.id)}>
            <span class="place"><span>{r.city}</span><b>{r.country}</b></span>
            <span class="zone"><span>{r.id.replace(/_/g, ' ')}</span><span>•</span><span>{r.offset}</span></span>
            <span class="time">{r.time}</span>
          </button>
        {/each}
      </div>
      <Scrollbar target={scroller} />
    </div>
  {:else}
    <StatusPage icon={icon('edit-find-symbolic')} title="No Results Found" description="Try a different search" />
  {/if}
</Dialog>

<style>
  .search { flex: 1; display: grid; padding: 3px 6px; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; overflow: hidden auto; scrollbar-width: none; }
  button { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; width: 100%; padding: 14px; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); text-align: left; content-visibility: auto; contain-intrinsic-height: auto 70px; outline: none; }
  button:hover { background: color-mix(in srgb, currentColor 4%, transparent); }
  button:active { background: color-mix(in srgb, currentColor 8%, transparent); }
  :global(:root[data-focus-ring]) button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .place { display: flex; gap: 6px; white-space: nowrap; min-width: 0; }
  .place > * { overflow: hidden; text-overflow: ellipsis; }
  .zone { grid-row: 2; display: flex; gap: 6px; font-size: 82%; line-height: 17px; opacity: .55; }
  .time { grid-area: 1 / 2 / 3; align-self: center; opacity: .55; font-variant-numeric: tabular-nums; }
</style>
