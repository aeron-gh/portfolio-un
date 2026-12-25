<svelte:options css="injected" />

<script lang="ts">
  // AdwPreferencesGroup: a title and a dimmed text over its rows.
  import type { Snippet } from 'svelte';
  import '../adw/adw.css';

  let { title, description, suffix, children }: { title?: string; description?: string; /** At the end of the title's line. */ suffix?: Snippet; children: Snippet } = $props();
</script>

<div class="adw-group">
  {#if !description}
    <h2 class="heading">{title}</h2>
    {#if suffix}<div class="suffix">{@render suffix()}</div>{/if}
  {:else}
    <div class="labels">{#if title}<h2>{title}</h2>{/if}<p>{description}</p></div>
  {/if}
  {@render children()}
</div>

<style>
  .suffix { display: flex; justify-content: end; height: 34px; margin-top: -40px; }
  .labels { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }
  .labels h2 { margin: 0; font-size: 1em; font-weight: bold; }
  p { margin: 0; white-space: pre-line; line-height: round(up, 140%, 1px); opacity: .55; } /* .body.dimmed */
</style>
