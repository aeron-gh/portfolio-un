<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { slide } from 'svelte/transition';
  import { prefersReducedMotion } from 'svelte/motion';
  import './adw.css';

  // AdwBanner under a header bar: one line and a button, sliding away when it is no longer needed.
  let { title, button, suggested = true, shown = true, natural = $bindable(0), onbutton, end }: {
    title: string;
    button?: string;
    /** The button-style: the plain one is grey. */
    suggested?: boolean;
    shown?: boolean;
    /** The width it asks for, to have the title beside its button. */
    natural?: number;
    onbutton?: () => void;
    /** In place of the button. */
    end?: Snippet;
  } = $props();

  // allocate_content in adw-banner.c: the title in the middle, else at the start, else over its button.
  const [PAD, GAP, GAP_CENTERED, BUTTON] = [6, 6, 36, 84];
  let [room, text, own] = $state([0, 0, 0]);
  $effect(() => {
    natural = 2 * PAD + PAD + text + GAP + Math.max(own, BUTTON);
  });
  const place = $derived.by(() => {
    if (!button || !room) return '';
    const wide = Math.max(own, BUTTON);
    if (PAD + text + GAP + wide > room) return 'below';
    return text + (wide + GAP_CENTERED) * 2 > room ? 'start' : '';
  });
</script>

{#if shown}
  <div class={['banner', place]} class:plain={end} role="group" aria-label={title} transition:slide={{ duration: prefersReducedMotion.current ? 0 : 250 }}>
    <i class="room" bind:clientWidth={room}></i>
    <i class="size" aria-hidden="true" data-text={title} bind:offsetWidth={text}></i>
    <i class="size adw-button text" aria-hidden="true" data-text={button} bind:offsetWidth={own}></i>
    <span>{title}</span>
    {#if end}<div class="end">{@render end()}</div>{:else}<button class="adw-button text" class:suggested onclick={onbutton}>{button}</button>{/if}
  </div>
{/if}

<style>
  .banner { position: relative; flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 46px; padding: 6px; background: color-mix(in srgb, #7d7d83 30%, var(--win-bg)); }
  :global(.window.backdrop) .banner { background: color-mix(in srgb, #7d7d83 15%, var(--win-bg)); }
  :global(.window.backdrop) .banner > * { opacity: .5; }
  span { grid-column: 2; text-align: center; font-weight: bold; }
  button, .end { justify-self: end; }
  button { min-width: 84px; }
  .room { position: absolute; inset: 0 6px auto; }
  .size { position: absolute; visibility: hidden; font-style: normal; font-weight: bold; white-space: nowrap; }
  .size::before { content: attr(data-text); }
  .start { grid-template-columns: 1fr auto; }
  .start span { grid-column: 1; margin-left: 6px; text-align: start; }
  .below { grid-template-columns: 1fr; row-gap: 9px; padding: 12px; }
  .below span { grid-column: 1; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .below button { justify-self: center; min-width: 160px; }
  .plain { min-height: 42px; padding: 0; } /* its padding belongs to the button it lacks */
  .end { margin-right: 3px; }
</style>
