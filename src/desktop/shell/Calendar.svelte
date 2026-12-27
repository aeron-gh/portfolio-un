<script lang="ts">
  import { icon } from './panel-icons';
  import { inUse } from '../system/locale.svelte';
  import { dayHeadings, monthGrid, monthLabel, weekNumber, weekStart } from '../system/calendar';
  import { prefs } from '../system/prefs.svelte';

  /** fixed: its days take no clicks (calendar.js, without a source of events). */
  let { today, selected = $bindable(), fixed = false }: { today: Date; selected: Date; fixed?: boolean } = $props();

  const start = $derived(prefs.weekStartDay || weekStart(inUse.tag)); // Sunday as 7 does the work of 0
  const headings = $derived(dayHeadings(start, inUse.tag));
  // The month on show; the Today button and picking a day bring it to the selected day's month.
  let shown = $state(new Date(selected.getFullYear(), selected.getMonth(), 1));
  $effect(() => {
    shown = new Date(selected.getFullYear(), selected.getMonth(), 1);
  });
  const days = $derived(monthGrid(shown.getFullYear(), shown.getMonth(), start, today));
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const step = (dir: 1 | -1) => (shown = new Date(shown.getFullYear(), shown.getMonth() + dir, 1));
</script>

<div class="calendar">
  <div class="month-header">
    <button class="pager" aria-label="Previous month" onclick={() => step(-1)}><span class="sym" style:--icon={`url(${icon('pan-start-symbolic')})`}></span></button>
    <span class="month-label">{monthLabel(shown, today, inUse.tag)}</span>
    <button class="pager" aria-label="Next month" onclick={() => step(1)}><span class="sym" style:--icon={`url(${icon('pan-end-symbolic')})`}></span></button>
  </div>
  <div class="grid" class:numbers={prefs.weekNumbers}>
    {#if prefs.weekNumbers}<span></span>{/if}
    {#each headings as h, i (i)}<span class="day-heading" aria-label={h.name}>{h.letter}</span>{/each}
    {#each days as d, i (d.date.getTime())}
      {#if prefs.weekNumbers && i % 7 === 0}
        {@const week = String(weekNumber(days[i + ((11 - start) % 7)].date)).padStart(2, '0')}<!-- the row's Thursday -->
        <span class="week" role="img" aria-label="Week {week}">{week}</span>
      {/if}
      <button
        class="day"
        disabled={fixed}
        class:weekend={d.weekend}
        class:other-month={!d.inMonth}
        class:today={d.today}
        class:selected={same(d.date, selected) && !d.today}
        aria-pressed={same(d.date, selected)}
        aria-label={d.date.toLocaleDateString(inUse.tag, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        onclick={() => (selected = d.date)}>{String(d.date.getDate()).padStart(2, '0')}</button>
    {/each}
  </div>
</div>

<style>
  /* .calendar in the compiled Yaru shell CSS. */
  .calendar { margin: 0 4px 4px; border: 1px solid transparent; }
  .month-header { display: flex; align-items: center; justify-content: space-between; }
  .pager { display: grid; place-items: center; width: 2.6em; height: 2.6em; border-radius: 999px; }
  .month-label { width: 10em; padding: 8px 0; border-radius: 999px; text-align: center; font-weight: 500; }
  .pager:hover, .day:enabled:hover { background: var(--cal-hover); }
  .grid { display: grid; grid-template-columns: repeat(7, auto); justify-content: center; }
  .numbers { grid-template-columns: repeat(8, auto); }
  /* Yaru's last typography rule makes all three regular. */
  .week { display: grid; align-items: center; margin: 6px; padding: 0 6px; border-radius: 4px; background: color-mix(in srgb, var(--cal-weekend) 20%, transparent); color: var(--cal-weekend); font-size: .818em; font-feature-settings: 'tnum'; }
  .day-heading { margin: 4px; padding: 3px 6px; font-size: .818em; text-align: center; color: var(--fg-insensitive); }
  .day { width: 3em; height: 3em; margin: 2px; border-radius: 999px; font-size: .818em; font-feature-settings: 'tnum'; }
  .day.weekend { color: var(--cal-weekend); }
  .day.other-month { color: color-mix(in srgb, var(--pop-fg) 50%, transparent); }
  .day.selected { background: var(--cal-selected); }
  .day:disabled { color: var(--fg-insensitive); }
  .day.today { background: var(--accent); color: #fff; }
  .day.today:disabled { background: color-mix(in srgb, var(--accent) 90%, #000); }
  button:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); }
</style>
