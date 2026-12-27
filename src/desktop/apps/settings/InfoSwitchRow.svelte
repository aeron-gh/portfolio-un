<svelte:options css="injected" />

<script lang="ts">
  // A row with a switch and, before it, a button that says more.
  import InfoButton from '../adw/InfoButton.svelte';
  import Switch from '../adw/Switch.svelte';

  let { title, subtitle, info, checked, disabled = false, first = false, onchange }: {
    title: string;
    subtitle?: string;
    info: string;
    checked: boolean;
    disabled?: boolean;
    /** It has the focus when its window opens. */
    first?: boolean;
    onchange: (checked: boolean) => void;
  } = $props();
  let row = $state<HTMLElement>();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
<div
  bind:this={row} class="adw-row activatable" tabindex={disabled ? undefined : 0} data-first={first || undefined} aria-disabled={disabled || undefined} title={disabled ? 'Unlock to Change This Setting' : undefined}
  onclick={(e) => !disabled && !(e.target as Element).closest('button') && onchange(!checked)}
  onkeydown={(e) => e.target === row && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onchange(!checked))}
>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  <InfoButton text={info} {disabled} />
  <button class="toggle" role="switch" aria-checked={checked} aria-label={title} {disabled} onclick={() => onchange(!checked)}><Switch {checked} /></button>
</div>

<style>
  .toggle { flex: none; display: flex; border-radius: 13px; }
  :global(:root[data-focus-ring]) .toggle:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
</style>
