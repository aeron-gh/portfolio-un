<svelte:options css="injected" />

<script lang="ts" module>
  export type Option = { title: string; subtitle: string; video: string };
</script>

<script lang="ts">
  import Radio from '../adw/Radio.svelte';
  import Film from './Film.svelte';

  // CcSplitRow: a choice between two moving pictures, each playing under the pointer.
  let { title, options, second, compact = false, disabled = false, onchange }: {
    title: string;
    options: [Option, Option];
    /** The second one is chosen. */
    second: boolean;
    /** One above the other. */
    compact?: boolean;
    disabled?: boolean;
    onchange: (second: boolean) => void;
  } = $props();
  let root = $state<HTMLElement>();

  /** cc_split_row_child_focus: left and right choose as they move. */
  function onkeydown(e: KeyboardEvent) {
    const to = ['ArrowLeft', 'ArrowRight'].indexOf(e.key);
    if (to < 0) return;
    e.preventDefault();
    onchange(!!to);
    root!.querySelectorAll('button')[to].focus();
  }
</script>

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="adw-row split" class:compact role="radiogroup" aria-label={title} aria-disabled={disabled || undefined} bind:this={root} {onkeydown}>
  <span class="name">{title}</span>
  <span class="options">
    {#each options as o, i (o.title)}
      <button role="radio" aria-checked={second === !!i} aria-label={o.title} tabindex={second === !!i ? 0 : -1} data-takes-focus {disabled} onclick={() => onchange(!!i)}>
        <span class="frame"><Film src={o.video} /></span>
        <span class="text">
          <Radio checked={second === !!i} />
          <span class="titles">{o.title}<span class="subtitle">{o.subtitle}</span></span>
        </span>
      </button>
    {/each}
  </span>
</div>

<style>
  /* common.css, row.split-row */
  .split { flex-direction: column; align-items: stretch; gap: 0; padding: 2px; }
  .name { margin: 15px 12px 9px; line-height: 18px; }
  .options { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; margin: 0 3px 3px; }
  .compact .options { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  button { display: flex; flex-direction: column; min-width: 0; border-radius: 9px; text-align: left; transition: background 250ms var(--ease), box-shadow 250ms var(--ease); outline: 0 solid transparent; }
  button:hover { background: color-mix(in srgb, currentColor 3%, var(--adw-card-bg)); box-shadow: 0 0 0 1px rgb(0 0 6 / 3%), 0 1px 3px 1px rgb(0 0 6 / 7%), 0 2px 6px 2px rgb(0 0 6 / 3%); }
  button:active { background: color-mix(in srgb, currentColor 8%, var(--adw-card-bg)); }
  :global(:root[data-focus-ring]) button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .frame { display: grid; place-items: center; margin: 9px; padding: 6px; border: 1px solid color-mix(in srgb, currentColor 14%, transparent); border-radius: 6px; background: var(--win-bg); }
  .text { display: flex; align-items: center; gap: 6px; margin: 0 0 9px 15px; }
  .titles { display: flex; flex-direction: column; gap: 3px; margin: 6px 0; min-width: 0; line-height: 18px; }
  .subtitle { font-size: .8333em; line-height: 15px; opacity: .55; }
</style>
