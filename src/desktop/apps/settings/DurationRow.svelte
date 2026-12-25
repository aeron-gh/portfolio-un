<svelte:options css="injected" />

<script lang="ts">
  // CcDurationRow: a length of time, changed in a popover with the big digits.
  import Popover from '../adw/Popover.svelte';
  import { icon } from '../icons';
  import TimeEditor from './TimeEditor.svelte';
  import { clampLimit, durationText } from './wellbeing';

  let { title, minutes, disabled = false, onchange }: { title: string; minutes: number; disabled?: boolean; onchange: (minutes: number) => void } = $props();
  let row = $state<HTMLButtonElement>();
  let arrow = $state<HTMLElement>();
  let at = $state<{ x: number; y: number } | null>(null);

  function toggle() {
    const r = arrow!.getBoundingClientRect();
    at = at ? null : { x: r.left + r.width / 2, y: r.bottom }; // the popover's parent is arrow_box
  }
</script>

<button bind:this={row} class="adw-row activatable" class:has-open-popup={at} aria-haspopup="dialog" aria-expanded={!!at} {disabled} onclick={toggle}>
  <span class="titles">{title}</span>
  <span>{durationText(minutes)}</span>
  <span bind:this={arrow} class="sym" style:--icon={`url(${icon('pan-down-symbolic')})`}></span>
</button>
{#if at && row}
  <Popover anchor={row} point={at} label={title} menu role="dialog" onclose={() => (at = null)} refocus={() => row?.focus()}>
    <div class="editor"><TimeEditor hour={Math.floor(minutes / 60)} minute={minutes % 60} h24 minutes={15} onchange={(h, m) => onchange(clampLimit(h * 60 + m))} /></div>
  </Popover>
{/if}

<style>
  .titles { flex: 1; min-width: 0; }
  .editor { padding: 6px; }
</style>
