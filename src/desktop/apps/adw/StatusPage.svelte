<script lang="ts">
  import type { Snippet } from 'svelte';
  import './adw.css';

  // AdwStatusPage (libadwaita 1.9): a dimmed 128px icon, a title-1 heading, a description and an optional child.
  let { icon, art, title, description, compact = !!art, children }: { icon?: string; art?: Snippet /* such as a 64px spinner */; title: string; description?: string; compact?: boolean; children?: Snippet } = $props();
</script>

<div class="statuspage" class:compact>
  <div class="box">
    {#if icon}<span class="sym icon" style:--icon={`url(${icon})`}></span>{:else if art}<div class="art">{@render art()}</div>{/if}
    <h2 class="title">{title}</h2>
    {#if description}<p class="description">{description}</p>{/if}
    {#if children}<div class="child">{@render children()}</div>{/if}
  </div>
</div>

<style>
  /* The quarter pixel: GTK rounds the half pixel of a centred box down, a browser up. */
  /* statuspage > scrolledwindow > viewport > box (margin 36px 12px, 36px apart), its clamp box (12px apart), .icon, .title. */
  .statuspage { flex: 1; min-height: 0; overflow: auto; display: grid; place-items: center; }
  .box { position: relative; top: -.25px; left: -.25px; margin: 36px 12px; display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 600px; text-align: center; }
  .icon { width: 128px; height: 128px; color: color-mix(in srgb, currentColor 55%, transparent); }
  .icon:not(:last-child) { margin-bottom: 24px; }
  .art { display: flex; margin-bottom: 12px; color: color-mix(in srgb, currentColor 55%, transparent); } /* statuspage.spinner */
  .title { margin: 0; font-size: 181%; font-weight: 800; }
  /* .compact: 24px round the box; the title is .title-2. */
  .compact .box { margin: 24px 12px; }
  .compact .title { font-size: 136%; }
  .compact .icon { width: 96px; height: 96px; }
  .compact .icon:not(:last-child) { margin-bottom: 12px; }
  .description { margin: 0; line-height: round(up, 140%, 1px); } /* .body, as GTK rounds a label up to whole pixels */
  .child { margin-top: 24px; }
  .compact .child { margin-top: 12px; }
  .child:empty { display: none; } /* a child bin with nothing in it is hidden, and takes no room */
</style>
