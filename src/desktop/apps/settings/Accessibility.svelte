<svelte:options css="injected" />

<script lang="ts">
  // The Accessibility page: cc-ua-panel.blp. Every group of choices has a page of its own.
  import type { Component } from 'svelte';
  import { access, updateAccess } from '../../system/access.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import AccessHearing from './AccessHearing.svelte';
  import AccessPointing from './AccessPointing.svelte';
  import AccessSeeing from './AccessSeeing.svelte';
  import AccessTyping from './AccessTyping.svelte';
  import AccessZoom from './AccessZoom.svelte';
  import { sym } from './page-icon';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const PAGES: [title: string, icon: string, view: Component<{ onback: () => void }>][] = [
    ['Seeing', 'seeing', AccessSeeing],
    ['Hearing', 'hearing', AccessHearing],
    ['Typing', 'typing', AccessTyping],
    ['Pointing and Clicking', 'pointing', AccessPointing],
    ['Zoom', 'zoom', AccessZoom],
  ];
  let Sub = $state.raw<Component<{ onback: () => void }>>();
</script>

<Panel title="Accessibility" covered={!!Sub}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Always Show Accessibility Menu" subtitle="Display the accessibility menu in the top bar" checked={access.menu} onchange={(menu) => updateAccess({ menu })} />
    </div>
    <div class="adw-boxed-list">
      {#each PAGES as [title, name, view] (name)}
        <ListRow {title} onactivate={() => (Sub = view)}>
          {#snippet prefix()}<span class="sym" style:--icon={`url(${sym(`org.gnome.Settings-accessibility-${name}-symbolic`)})`}></span>{/snippet}
        </ListRow>
      {/each}
    </div>
  </PreferencesPage>
</Panel>

{#if Sub}<Sub onback={() => (Sub = undefined)} />{/if}
