<svelte:options css="injected" />

<script lang="ts">
  // The Date & Time window of cc-datetime-page.blp: every change counts at once.
  import Dialog from '../adw/Dialog.svelte';
  import Popover from '../adw/Popover.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import { inUse } from '../../system/locale.svelte';
  import { icon } from '../icons';
  import { dateOrder, localeOf, ownFormats } from './locales';
  import PreferencesPage from './PreferencesPage.svelte';
  import TimeEditor from './TimeEditor.svelte';

  let { now, h24, onset, onclose }: { now: Date; h24: boolean; onset: (to: Date) => void; onclose: () => void } = $props();
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let anchor = $state<HTMLElement>();
  let choosing = $state(false);
  const [year, month, day] = $derived([now.getFullYear(), now.getMonth(), now.getDate()]);
  const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

  /** month_year_changed: a day the new month does not have becomes its last one. */
  function set(y: number, m: number, d: number, hours = now.getHours(), minutes = now.getMinutes()) {
    const to = new Date(now);
    to.setFullYear(y, m, Math.min(d, daysIn(y, m)));
    to.setHours(hours, minutes);
    onset(to);
  }
</script>

<Dialog title="Date & Time" width={430} {onclose}>
  <PreferencesPage>
    <TimeEditor hour={now.getHours()} minute={now.getMinutes()} {h24} onchange={(h, m) => set(year, month, day, h, m)} />
    <div class="adw-boxed-list">
      {#each dateOrder(localeOf(inUse.formats || ownFormats(navigator.language))) as part (part)}
        {#if part === 'year'}
          <div class="adw-row spin"><span>Year</span><SpinButton row label="Year" value={year} min={1} max={9999} text={String(year)} onchange={(y) => set(y, month, day)} /></div>
        {:else if part === 'month'}
          <button class="adw-row activatable" aria-haspopup="listbox" aria-expanded={choosing} onclick={() => (choosing = true)}>
            <span class="titles">Month</span>
            <span class="month" bind:this={anchor}>{MONTHS[month]}<span class="sym" style:--icon={`url(${icon('pan-down-symbolic')})`}></span></span>
          </button>
        {:else}
          <div class="adw-row spin"><span>Day</span><SpinButton row label="Day" value={day} min={1} max={daysIn(year, month)} text={String(day)} onchange={(d) => set(year, month, d)} /></div>
        {/if}
      {/each}
    </div>
  </PreferencesPage>
</Dialog>
{#if choosing && anchor}
  <Popover {anchor} label="Month" onclose={() => (choosing = false)}>
    <div class="grid" role="listbox" aria-label="Month">
      {#each MONTHS as name, i (name)}
        <button role="option" aria-selected={i === month} onclick={() => (set(year, i, day), (choosing = false))}>
          <span>{name}</span><span class="sym" class:off={i !== month} style:--icon={`url(${icon('object-select-symbolic')})`}></span>
        </button>
      {/each}
    </div>
  </Popover>
{/if}

<style>
  .spin > span:first-child { flex: none; }
  .month { align-self: stretch; display: flex; align-items: center; gap: 6px; }
  .grid { display: grid; grid-template-rows: repeat(6, auto); grid-auto-flow: column; margin: 3px; }
  .grid button { display: flex; align-items: center; padding: 9px; border-radius: 6px; text-align: left; }
  .grid button:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .grid button > :first-child { width: 96px; }
  .off { visibility: hidden; }
</style>
