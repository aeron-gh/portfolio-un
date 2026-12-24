<svelte:options css="injected" />

<script lang="ts">
  // The Storage page of a snap: storage-page in cc-applications-panel.blp. Settings looks for data and cache where a
  // Flatpak keeps them, so a snap has none.
  import ButtonRow from '../adw/ButtonRow.svelte';
  import { formatSize } from '../files/format';
  import type { AppEntry } from '../registry';
  import { sizeOf, titleOf } from './applications';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { app, onback }: { app: AppEntry; onback: () => void } = $props();
  const size = $derived(sizeOf(app.id));
</script>

{#snippet description()}How much disk space <b>{titleOf(app)}</b> is occupying with app data and caches{/snippet}

<Panel title="Storage" from={titleOf(app)} {onback}>
  <PreferencesPage {description}>
    <div class="adw-boxed-list">
      {#each [['App', size], ['Data', 0], ['Cache', 0], ['Total', size]] as const as [title, bytes] (title)}
        <div class="adw-row property"><span class="titles"><span>{title}</span><span class="subtitle">{formatSize(bytes)}</span></span></div>
      {/each}
    </div>
    <ButtonRow title="Clear Cache" disabled />
  </PreferencesPage>
</Panel>
