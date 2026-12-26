<svelte:options css="injected" />

<script lang="ts">
  // cc-ua-zoom-page.blp and .c.
  import { access, updateAccess } from '../../system/access.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import ExpanderRow from '../adw/ExpanderRow.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import ScaleRow from './ScaleRow.svelte';

  let { onback }: { onback: () => void } = $props();
</script>

<Panel title="Zoom" from="Accessibility" {onback}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Desktop Zoom" subtitle="Magnify the entire screen" checked={access.zoom} onchange={(zoom) => updateAccess({ zoom })} />
    </div>
    <Group title="Magnifier">
      <div class="adw-boxed-list">
        <div class="adw-row">
          <span class="titles">Magnification Factor</span>
          <SpinButton row label="Magnification Factor" value={Math.round(access.zoomFactor * 100)} min={100} max={2000} step={25} page={100} digits={2} text={access.zoomFactor.toFixed(2)} onchange={(v) => updateAccess({ zoomFactor: v / 100 })} />
        </div>
        <ComboRow title="Magnifier View" items={['Follow Mouse Cursor', 'Screen Area']} bind:selected={() => +!access.zoomLens, (i) => updateAccess({ zoomLens: !i })} />
        <SwitchRow title="Extend Outside Screen Edges" checked={access.zoomOutside} disabled={access.zoomLens} onchange={(zoomOutside) => updateAccess({ zoomOutside })} />
        <ComboRow title="Screen Area" items={['Full Screen', 'Top Half', 'Bottom Half', 'Left Half', 'Right Half']} bind:selected={() => access.zoomArea, (zoomArea) => updateAccess({ zoomArea })} />
        <ComboRow title="Follow Behavior" items={['Moves with Contents', 'Pushes Contents Around', 'Remains Centered']} bind:selected={() => access.zoomFollow, (zoomFollow) => updateAccess({ zoomFollow })} />
      </div>
    </Group>
    <Group title="Crosshairs">
      <div class="adw-boxed-list">
        <ExpanderRow title="Crosshair Lines" subtitle="Mark the cursor location in the magnifier region using lines" on={access.crosshairs} onchange={(crosshairs) => updateAccess({ crosshairs })}>
          <SwitchRow title="Overlap Mouse Cursor" checked={access.crosshairsOverlap} onchange={(crosshairsOverlap) => updateAccess({ crosshairsOverlap })} />
          <ScaleRow wide title="Thickness" value={access.crosshairsThickness} min={1} max={100} step={1} page={10} marks={[1, 8, 100]} markText={['Thin', '', 'Thick']} onchange={(crosshairsThickness) => updateAccess({ crosshairsThickness })} />
          <ScaleRow wide title="Length" value={access.crosshairsLength} max={100} step={1} page={10} marks={[0, 20, 100]} markText={['Short', '', 'Long']} onchange={(crosshairsLength) => updateAccess({ crosshairsLength })} />
          <!-- ponytail: GTK's window to pick a color is not built -->
          <div class="adw-row"><span class="titles">Color</span><button class="adw-button color" aria-label="Color"><span style:--color={access.crosshairsColor}></span></button></div>
        </ExpanderRow>
      </div>
    </Group>
    <Group title="Color Filters">
      <div class="adw-boxed-list">
        <SwitchRow title="Inverted" subtitle="Invert colors in the magnifier region" checked={access.invert} onchange={(invert) => updateAccess({ invert })} />
        <ScaleRow wide title="Brightness" value={access.brightness} min={-0.8} max={0.8} step={0.02} page={0.2} marks={[-0.8, 0, 0.8]} markText={['Low', '', 'High']} onchange={(brightness) => updateAccess({ brightness })} />
        <ScaleRow wide title="Contrast" value={access.contrast} min={-0.8} max={0.8} step={0.02} page={0.2} marks={[-0.8, 0, 0.8]} markText={['Low', '', 'High']} onchange={(contrast) => updateAccess({ contrast })} />
        <ScaleRow wide title="Color" value={access.saturation} step={0.01} page={0.1} marks={[0, 1]} markText={['None', 'Full']} onchange={(saturation) => updateAccess({ saturation })} />
      </div>
    </Group>
  </PreferencesPage>
</Panel>

<style>
  .color { padding: 5px; }
  /* cross-hairs-opacity is 66%, so GTK's chess pattern shows through. */
  .color span {
    width: 35px; height: 24px; border-radius: 4px;
    background: linear-gradient(color-mix(in srgb, var(--color) 66%, transparent) 0 0), repeating-conic-gradient(#555 0 25%, #a8a8a8 0 50%) 0 0 / 20px 20px;
  }
</style>
