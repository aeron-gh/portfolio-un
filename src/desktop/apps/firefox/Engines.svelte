<svelte:options css="injected" />

<script lang="ts">
  // The search engine picker (.searchmode-switcher-panel-list)
  import { onMount } from 'svelte';
  import { ENGINES, LOCAL } from './engines';
  import settings from './icons/settings.svg?url';
  import Panel, { rows, type PanelProps } from './Panel.svelte';
  import type { Mode } from './session.svelte';

  let { anchor, act, onclose }: PanelProps = $props();
  // opened with a key: the first row has the focus
  onMount(() => void (document.activeElement === anchor && anchor.closest('.ff')?.querySelector<HTMLElement>('.fx-panel button')?.focus()));
  const row = (m: Mode) => ({
    label: m.name, img: m.img, icon: m.icon, keys: m.name === 'Tabs' ? 'Ctrl+Shift+A' : undefined,
    run(e: MouseEvent) {
      const behind = !!m.to && (e.button === 1 || e.ctrlKey); // #remoteSearch: a tab in the background, and the picker stays
      if (!behind) onclose();
      act.search(m, behind);
    },
  });
</script>

<Panel {anchor} {onclose} start width={17} views={{ main: { body } }} />

{#snippet body()}
  <div class="with">Search with:</div>
  {@render rows([...ENGINES.map(row), 'sep', ...LOCAL.map(row), 'sep', { label: 'Settings', icon: settings, run: onclose }], () => {})}
{/snippet}

<style>
  .with { margin: 0 8px; padding: 8px; line-height: 18px; color: color-mix(in srgb, currentColor 69%, transparent); }
  .with ~ :global(.item) { gap: 7.3333px; }
</style>
