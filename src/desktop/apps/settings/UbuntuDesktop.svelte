<svelte:options css="injected" />

<script lang="ts">
  // The Ubuntu Desktop page: Ubuntu's own cc-ubuntu-panel.blp and .c.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import Scale from '../adw/Scale.svelte';
  import Switch from '../adw/Switch.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const SIZES = [['small', 'Small'], ['standard', 'Normal'], ['large', 'Large'], ['tiny', 'Tiny']] as const;
  const CORNERS = [['top-left', 'Top Left'], ['top-right', 'Top Right'], ['bottom-left', 'Bottom Left'], ['bottom-right', 'Bottom Right']] as const;
  const SIDES = [['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']] as const;
  const w = useWindow();
  /** A window of its own, attached to this one. */
  async function configure() {
    const view = (await import('./DockDialog.svelte')).default;
    void launch('settings', undefined, { view, size: { w: 386, h: 314, minW: 386, minH: 314 }, title: 'Dock', parent: w.win.id });
  }
  /** The extension turns GNOME's own edge tiling off, and gives it back when it goes. */
  const enhance = () => updatePrefs({ tiling: !prefs.tiling, edgeTiling: prefs.tiling });
  const names = (list: readonly (readonly [string, string])[]) => list.map(([, name]) => name);
  const find = (list: readonly (readonly [string, string])[], id: string) => Math.max(0, list.findIndex(([i]) => i === id));
</script>

<Panel title="Ubuntu Desktop">
  <PreferencesPage>
    <div class="adw-group">
      <h2 class="heading">Desktop Icons</h2>
      <div class="adw-boxed-list">
        <ComboRow title="Size" items={names(SIZES)} bind:selected={() => find(SIZES, prefs.iconSize), (i) => updatePrefs({ iconSize: SIZES[i][0] })} />
        <ComboRow title="Position of New Icons" items={names(CORNERS)} bind:selected={() => find(CORNERS, prefs.iconCorner), (i) => updatePrefs({ iconCorner: CORNERS[i][0] })} />
        <SwitchRow title="Show Home Folder" checked={prefs.showHome} onchange={(showHome) => updatePrefs({ showHome })} />
      </div>
    </div>
    <div class="adw-group lower">
      <h2 class="heading">Dock</h2>
      <div class="adw-boxed-list">
        <SwitchRow title="Auto-hide the Dock" subtitle="The dock hides when any windows overlap with it" checked={prefs.dockAutohide} onchange={(dockAutohide) => updatePrefs({ dockAutohide })} />
        <SwitchRow title="Panel Mode" subtitle="The dock extends to the screen edge" checked={prefs.dockPanel} onchange={(dockPanel) => updatePrefs({ dockPanel })} />
        <div class="adw-row activatable">
          <span class="titles">Icon Size</span>
          <span class="number">{prefs.dockSize}</span>
          <span class="scale"><Scale label="Icon Size" value={prefs.dockSize / 2} min={8} max={32} step={1} page={4} marks={[24]} text={String(prefs.dockSize)} onchange={(v) => updatePrefs({ dockSize: Math.trunc(v) * 2 })} /></span>
        </div>
        <ComboRow title="Show on" items={['All displays', 'Primary Display (1)']} bind:selected={() => (prefs.dockEverywhere ? 0 : 1), (i) => updatePrefs({ dockEverywhere: i === 0 })} />
        <ComboRow title="Position on Screen" items={names(SIDES)} bind:selected={() => find(SIDES, prefs.dockSide), (i) => updatePrefs({ dockSide: SIDES[i][0] })} />
        <ListRow title="Configure Dock Behavior" dim onactivate={configure} />
      </div>
    </div>
    <div class="adw-group lower last">
      <div class="header">
        <h2 class="heading">Enhanced Tiling</h2>
        <button role="switch" aria-checked={prefs.tiling} aria-label="Enhanced Tiling" onclick={enhance}><Switch checked={prefs.tiling} /></button>
      </div>
      <div class="adw-boxed-list">
        <SwitchRow title="Tiling Popup" subtitle="Show a list of open apps to fill empty screen space after tiling a window" disabled={!prefs.tiling} checked={prefs.tilingPopup} onchange={(tilingPopup) => updatePrefs({ tilingPopup })} />
        <SwitchRow title="Tile Groups" subtitle="Keep windows grouped together when tiled, so that raising one brings up the group" disabled={!prefs.tiling} checked={prefs.tileGroups} onchange={(tileGroups) => updatePrefs({ tileGroups })} />
      </div>
    </div>
  </PreferencesPage>
</Panel>

<style>
  .lower { margin-top: 16px; }
  .last { margin-bottom: 16px; }
  .number { margin-right: -8px; opacity: .55; font-variant-numeric: tabular-nums; }
  .scale { flex: none; display: flex; width: 238px; }
  .header { display: flex; align-items: center; min-height: 34px; }
  .header .heading { flex: 1; margin: 0; font-size: 1em; line-height: 18px; font-weight: bold; }
  .header button { display: flex; border-radius: 14px; }
</style>
