<svelte:options css="injected" />

<script lang="ts">
  // "Configure Dock Behavior": cc-ubuntu-dock-dialog.blp, a GtkDialog.
  import { layers } from '../../system/layers.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import RadioRow from '../adw/RadioRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import type { AppProps } from '../registry';

  let { winId }: AppProps = $props();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="dock-dialog" onkeydown={(e) => e.key === 'Escape' && !layers.open && close(winId)} onmousedown={keepFocus}>
  <HeaderBar />
  <div class="groups">
    <div class="adw-boxed-list">
      <SwitchRow title="Show Volumes and Devices" checked={prefs.dockVolumes} onchange={(dockVolumes) => updatePrefs({ dockVolumes })} />
      <RadioRow check title="Include Unmounted Volumes" disabled={!prefs.dockVolumes} checked={prefs.dockUnmounted} onselect={() => updatePrefs({ dockUnmounted: !prefs.dockUnmounted })} />
      <RadioRow check title="Include Network Volumes" disabled={!prefs.dockVolumes} checked={prefs.dockNetwork} onselect={() => updatePrefs({ dockNetwork: !prefs.dockNetwork })} />
    </div>
    <div class="adw-boxed-list">
      <SwitchRow title="Show Trash" checked={prefs.dockTrash} onchange={(dockTrash) => updatePrefs({ dockTrash })} />
    </div>
  </div>
</div>

<style>
  .dock-dialog { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .dock-dialog > :global(.headerbar) { z-index: 1; box-shadow: inset 0 -1px var(--hb-shade), 0 1px color-mix(in srgb, var(--hb-shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--hb-shade) 50%, transparent); }
  .groups { display: flex; flex-direction: column; gap: 26px; padding: 11px 12px 12px; } /* two 12px margins and the box's 2px */
</style>
