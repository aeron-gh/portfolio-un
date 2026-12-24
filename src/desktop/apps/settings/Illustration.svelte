<svelte:options css="injected" />

<script lang="ts" module>
  /** adw_accent_color_to_rgba, GNOME's own accents and not Yaru's: orange as measured in the real app. */
  export const FILL = {
    blue: '#3584e4', teal: '#2190a4', green: '#3a944a', yellow: '#c88800', orange: '#ed5b00',
    red: '#e62d42', pink: '#d56199', purple: '#9141ac', slate: '#6f8396', brown: '#b39169',
  };
</script>

<script lang="ts">
  import { settings } from '../../system/settings.svelte';
  import Film from './Film.svelte';

  // CcIllustratedRow's picture, under the row's texts: only its shape counts, the accent fills it.
  let { src, width = 160, film = false }: { src: string; width?: number; film?: boolean } = $props();
</script>

<span class="frame">{#if film}<Film {src} />{:else}<span class="picture" style:width="{width}px" style:--shape={`url("${src}")`} style:background={FILL[settings.accent]}></span>{/if}</span>

<style>
  :global(.adw-row:has(> .frame)) { flex-wrap: wrap; row-gap: 0; }
  :global(.adw-row:has(> .frame) > .titles) { justify-content: center; height: 50px; margin: 0; }
  :global(.adw-row:has(> .frame) > .titles:has(.subtitle)) { padding-bottom: 2px; }
  .frame { flex: 0 0 100%; display: grid; place-items: center; height: 166px; margin-bottom: 12px; border: 1px solid color-mix(in srgb, currentColor 14%, transparent); border-radius: 6px; background: var(--win-bg); }
  .picture { height: 94px; mask: var(--shape) center / contain no-repeat; }
  /* A row that is off: the picture turns pale, its frame does not. */
  :global(.adw-row) > .frame { filter: none; }
  :global(.adw-row:disabled) .picture { opacity: .5; }
</style>
