<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import './adw.css';
  import Popover from './Popover.svelte';

  // CcListRowInfoButton: more about a row, in a popover.
  let { text, disabled = false }: { text: string; disabled?: boolean } = $props();
  let button = $state<HTMLElement>();
  let open = $state(false);
</script>

<button bind:this={button} class="adw-button flat image" aria-label="More Information" title="More Information" aria-expanded={open} {disabled} onclick={() => (open = !open)}>
  <span class="sym" style:--icon={`url(${icon('info-outline-symbolic')})`}></span>
</button>
{#if open && button}<Popover anchor={button} label="More Information" onclose={() => (open = false)}><p>{text}</p></Popover>{/if}

<style>
  p { margin: 6px; width: max-content; max-width: 50ch; line-height: 18px; } /* max-width-chars 50 */
</style>
