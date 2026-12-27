<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import './adw.css';
  import externalLink from './assets/adw-external-link-symbolic.svg?url';

  // AdwButtonRow in a group with separate rows: a card of its own with a bold title in its middle.
  let { title, start, arrow = false, external = false, destructive = false, suggested = false, first, disabled = false, onactivate }: {
    title: string;
    /** An icon before the title. */
    start?: string;
    arrow?: boolean;
    /** It opens another program: a link icon at its end. */
    external?: boolean;
    destructive?: boolean;
    suggested?: boolean;
    /** A new dialog gives it the focus. */
    first?: boolean;
    disabled?: boolean;
    onactivate?: () => void;
  } = $props();
</script>

<div class="adw-boxed-list">
  <button class="adw-row activatable" class:destructive class:suggested data-first={first || undefined} {disabled} onclick={onactivate}>
    {#if start}<span class="sym" style:--icon={`url(${start})`}></span>{/if}
    <span>{title}</span>
    {#if arrow || external}<span class="sym" style:--icon={`url(${external ? externalLink : icon('go-next-symbolic')})`}></span>{/if}
  </button>
</div>

<style>
  button { justify-content: center; min-height: 44px !important; font-weight: bold; }
  .destructive { color: var(--adw-destructive); }
  .suggested { color: #fff; background-color: var(--accent); }
  button.suggested:hover { background: linear-gradient(rgb(255 255 255 / .1) 0 0) var(--accent); }
  button.suggested:active { background: linear-gradient(rgb(0 0 6 / .2) 0 0) var(--accent); }
  /* The whole row is dimmed over a white card, so its title stays white. */
  button.suggested:disabled { background: color-mix(in srgb, var(--accent) 50%, transparent); }
  .suggested:disabled > * { filter: none; }
</style>
