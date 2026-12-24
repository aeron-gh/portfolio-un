<svelte:options css="injected" />

<script lang="ts">
  // The Multitasking page: cc-multitasking-panel.blp and .c. "System" is hidden: the session cannot reopen windows.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import screenEdges from './art/active-screen-edges.svg?url';
  import hotCorner from './art/hot-corner.svg?url';
  import primaryDisplay from './art/workspaces-primary-display.svg?url';
  import spanDisplays from './art/workspaces-span-displays.svg?url';
  import Illustration from './Illustration.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  /** fixed_workspaces_changed_cb: with one workspace there is nothing to spread over displays. */
  const single = $derived(!prefs.dynamicWorkspaces && prefs.workspaces <= 1);
</script>

<Panel title="Multitasking">
  <PreferencesPage>
    <div class="adw-group">
      <h2 class="heading">Screen Edges</h2>
      <div class="separate">
        <div class="adw-boxed-list">
          <SwitchRow title="Hot Corner" subtitle="Touch the top-left corner to open the Activities Overview" checked={prefs.hotCorner} onchange={(hotCorner) => updatePrefs({ hotCorner })}><Illustration src={hotCorner} /></SwitchRow>
        </div>
        <div class="adw-boxed-list">
          <SwitchRow title="Window Resize" subtitle="Drag windows against the top, left, and right screen edges to resize them" checked={prefs.edgeTiling} onchange={(edgeTiling) => updatePrefs({ edgeTiling })}><Illustration src={screenEdges} /></SwitchRow>
        </div>
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading">Workspaces</h2>
      <div class="adw-boxed-list" role="radiogroup" aria-label="Workspaces">
        <RadioRow title="Dynamic Workspaces" subtitle="Automatically removes empty workspaces" checked={prefs.dynamicWorkspaces} onselect={() => updatePrefs({ dynamicWorkspaces: true })} />
        <RadioRow title="Fixed Number of Workspaces" subtitle="Specify a number of permanent workspaces" checked={!prefs.dynamicWorkspaces} onselect={() => updatePrefs({ dynamicWorkspaces: false })} />
        <div class="adw-row" aria-disabled={prefs.dynamicWorkspaces}>
          <span class="titles">Number of Workspaces</span>
          <SpinButton row label="Number of Workspaces" value={prefs.workspaces} min={1} max={36} text={String(prefs.workspaces)} disabled={prefs.dynamicWorkspaces} onchange={(workspaces) => updatePrefs({ workspaces })} />
        </div>
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading" class:off={single}>Multi-Monitor</h2>
      <div class="adw-boxed-list" role="radiogroup" aria-label="Multi-Monitor">
        <RadioRow title="Workspaces on primary display only" disabled={single} checked={prefs.primaryOnly} onselect={() => updatePrefs({ primaryOnly: true })}><Illustration src={primaryDisplay} width={326} /></RadioRow>
        <RadioRow title="Workspaces on all displays" disabled={single} checked={!prefs.primaryOnly} onselect={() => updatePrefs({ primaryOnly: false })}><Illustration src={spanDisplays} width={326} /></RadioRow>
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading" class:off={single}>App Switching</h2>
      <div class="adw-boxed-list" role="radiogroup" aria-label="App Switching">
        <RadioRow title="Include apps from all workspaces" disabled={single} checked={!prefs.currentWorkspaceOnly} onselect={() => updatePrefs({ currentWorkspaceOnly: false })} />
        <RadioRow title="Include apps from the current workspace only" disabled={single} checked={prefs.currentWorkspaceOnly} onselect={() => updatePrefs({ currentWorkspaceOnly: true })} />
      </div>
    </div>
    <div class="adw-group">
      <div class="adw-boxed-list" role="radiogroup" aria-label="Monitors">
        <RadioRow title="Include apps from all monitors" checked={!prefs.eachMonitorOnly} onselect={() => updatePrefs({ eachMonitorOnly: false })} />
        <RadioRow title="Include apps from each monitor only" checked={prefs.eachMonitorOnly} onselect={() => updatePrefs({ eachMonitorOnly: true })} />
      </div>
    </div>
  </PreferencesPage>
</Panel>

<style>
  .separate { display: flex; flex-direction: column; gap: 12px; } /* separate-rows */
  .off { opacity: .5; }
</style>
