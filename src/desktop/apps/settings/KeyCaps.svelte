<svelte:options css="injected" />

<script lang="ts">
  // GtkShortcutLabel: a key's parts as caps, with a plus between them.
  import { parts } from './keybindings';

  let { combo }: { combo: string } = $props();
</script>

<span class="shortcut">
  {#if combo}{#each parts(combo) as part, i (i)}{#if i}<span class="plus">+</span>{/if}<kbd class:held={i < parts(combo).length - 1}>{part}</kbd>{/each}{:else}<span class="plus">Disabled</span>{/if}
</span>

<style>
  .shortcut { display: flex; justify-content: center; gap: 6px; }
  .plus { align-self: center; opacity: .55; }
  .held { min-width: 50px; } /* gtkshortcutlabel.c: a modifier's cap is wider */
  kbd {
    display: grid; place-items: center; min-width: 32px; min-height: 29px; padding: 1px 6px 3px; border-radius: 6px; font: inherit; font-size: smaller;
    background: color-mix(in srgb, currentColor 10%, transparent); box-shadow: inset 0 -2px var(--adw-card-shade);
  }
</style>
