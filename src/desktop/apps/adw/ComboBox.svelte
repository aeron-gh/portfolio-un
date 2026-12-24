<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import Entry from './Entry.svelte';
  import Popover from './Popover.svelte';
  import PopoverMenu, { type MenuItem } from './PopoverMenu.svelte';
  import './adw.css';

  // GtkComboBox, or with `entry` a GtkComboBoxText one can write in: a button as wide as its list.
  let { value = $bindable(), options, label, entry = false, wrong = false, disabled = false, title }: {
    value: string;
    /** null: a line between two of them. */
    options: (string | null)[];
    label: string;
    entry?: boolean;
    wrong?: boolean;
    disabled?: boolean;
    title?: string;
  } = $props();

  let box = $state<HTMLElement>();
  let button = $state<HTMLElement>();
  let open = $state(false);
  const sections = $derived(
    options.reduce<MenuItem[][]>((all, o) => (o === null ? [...all, []] : [...all.slice(0, -1), [...all.at(-1)!, { label: o, onactivate: () => (value = o) }]]), [[]]),
  );
</script>

<span bind:this={box} class="combo" {title}>
  {#if entry}<Entry bind:value {label} state={wrong ? 'error' : undefined} {disabled} />{/if}
  <button
    bind:this={button} class="adw-button" class:image={entry} class:whole={!entry} class:wrong {disabled} data-takes-focus
    aria-haspopup="menu" aria-expanded={open} aria-label={entry ? `${label} choices` : label} onclick={() => (open = !open)}
    onkeydown={(e) => e.key === 'ArrowDown' && (e.preventDefault(), (open = true))}
  >{#if !entry}<span class="text">{value}</span>{/if}<span class="sym" style:--icon={`url(${icon('pan-down-symbolic')})`}></span></button>
</span>

{#if open && box}
  <Popover anchor={box} {label} menu arrow={false} offset={6} align="start" onclose={() => (open = false)} refocus={() => button?.focus()}>
    <div style:width="{box.offsetWidth - 2}px"><PopoverMenu {sections} onclose={() => (open = false)} /></div>
  </Popover>
{/if}

<style>
  .combo { flex: 1; display: flex; min-width: 0; }
  .whole { flex: 1; display: flex; min-width: 0; padding: 5px 10px 5px 12px; text-align: left; }
  .text { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sym { flex: none; }
  /* button.combo:checked */
  .combo .adw-button[aria-expanded='true'] { background: color-mix(in srgb, currentColor 30%, transparent); }
  .wrong { color: var(--adw-destructive); }
  /* box.linked: the parts overlap by 1px, which shows as a line. */
  .combo > :global(.entry) { border-radius: 9px 0 0 9px; }
  .combo .image { flex: none; width: 36px; margin-left: -1px; border-radius: 0 9px 9px 0; }
</style>
