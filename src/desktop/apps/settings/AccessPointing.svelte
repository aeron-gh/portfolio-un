<svelte:options css="injected" />

<script lang="ts">
  // cc-ua-mouse-page.blp and .c.
  import { access, updateAccess } from '../../system/access.svelte';
  import ExpanderRow from '../adw/ExpanderRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import ScaleRow from './ScaleRow.svelte';

  let { onback }: { onback: () => void } = $props();
  const SHORT = ['Short', '', 'Long'];
</script>

<Panel title="Pointing & Clicking" from="Accessibility" {onback}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Mouse Keys" subtitle="Use numeric keypad to move your mouse pointer" checked={access.mouseKeys} onchange={(mouseKeys) => updateAccess({ mouseKeys })} />
      <SwitchRow title="Locate Pointer" subtitle="Reveal pointer location by pressing Left Ctrl" checked={access.locatePointer} onchange={(locatePointer) => updateAccess({ locatePointer })} />
      <SwitchRow title="Activate Windows on Hover" subtitle="Place the pointer over a window to activate it" checked={access.focusOnHover} onchange={(focusOnHover) => updateAccess({ focusOnHover })} />
      <ScaleRow title="Double-Click Delay" value={access.doubleClick} min={100} max={1000} step={100} page={100} marks={[100, 400, 1000]} markText={SHORT} onchange={(doubleClick) => updateAccess({ doubleClick })} />
    </div>
    <Group title="Click Assist">
      <div class="adw-boxed-list">
        <ExpanderRow title="Simulated Secondary Click" subtitle="Secondary click by holding down the primary mouse button" on={access.secondaryClick} onchange={(secondaryClick) => updateAccess({ secondaryClick })}>
          <ScaleRow title="Acceptance Delay" value={access.secondaryDelay} min={0.5} max={3} step={0.1} page={0.1} marks={[0.5, 1.2, 3]} markText={SHORT} onchange={(secondaryDelay) => updateAccess({ secondaryDelay })} />
        </ExpanderRow>
        <ExpanderRow title="Hover Click" subtitle="Trigger a click when the pointer hovers" on={access.hoverClick} onchange={(hoverClick) => updateAccess({ hoverClick })}>
          <ScaleRow title="Delay" value={access.hoverDelay} min={0.2} max={3} step={0.1} page={0.1} marks={[0.2, 1.2, 3]} markText={SHORT} onchange={(hoverDelay) => updateAccess({ hoverDelay })} />
          <ScaleRow title="Motion Threshold" value={access.hoverThreshold} max={30} step={1} page={1} marks={[0, 10, 30]} markText={['Small', '', 'Large']} onchange={(hoverThreshold) => updateAccess({ hoverThreshold })} />
        </ExpanderRow>
      </div>
    </Group>
  </PreferencesPage>
</Panel>
