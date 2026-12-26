<svelte:options css="injected" />

<script lang="ts">
  // The Sound page: cc-sound-panel.blp and .c, cc-alert-chooser-page.blp, cc-volume-levels-page.blp.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import LevelBar from '../adw/LevelBar.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import Scale from '../adw/Scale.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import card from './art/audio-card-symbolic.svg?url';
  import systemSounds from './art/audio-x-generic.png?url';
  import systemSounds2x from './art/audio-x-generic@2x.png?url';
  import Panel from './Panel.svelte';
  import { play } from '../../system/play';
  import PreferencesPage from './PreferencesPage.svelte';
  import bell from './sounds/bell.oga?url';
  import click from './sounds/click.ogg?url';
  import hum from './sounds/hum.ogg?url';
  import string from './sounds/string.ogg?url';
  import swing from './sounds/swing.ogg?url';
  import SpeakerTest from './SpeakerTest.svelte';
  import VolumeSlider from './VolumeSlider.svelte';

  const ALERTS: [id: string, name: string, file?: string][] = [['none', 'None'], ['default', 'Default', bell], ['click', 'Click', click], ['string', 'String', string], ['swing', 'Swing', swing], ['hum', 'Hum', hum]];

  let page = $state<'levels' | 'alert' | null>(null);
  let testing = $state(false);
  function overamplify(on: boolean) {
    updatePrefs({ overamplify: on });
    if (!on && settings.volume > 100) updateSettings({ volume: 100 });
  }
  function choose(id: string, file?: string) {
    updatePrefs({ alertSound: id });
    if (file) play(file, 0, prefs.systemMuted ? 0 : prefs.systemVolume / 100);
  }
</script>

{#snippet dialogs()}{#if testing}<SpeakerTest onclose={() => (testing = false)} />{/if}{/snippet}

<Panel title="Sound" covered={!!page} {dialogs}>
  <PreferencesPage>
    <div class="adw-group">
      <div class="header">
        <h2 class="heading">Output</h2>
        <span class="level"><LevelBar value={0} label="Output level" /></span>
        <button class="adw-button text" onclick={() => (testing = true)}>Test…</button>
      </div>
      <div class="adw-boxed-list">
        <div class="adw-row"><span class="titles">Output Device</span><span class="sym" style:--icon={`url(${card})`}></span><span>Speakers</span></div>
        <div class="adw-row scale-row">
          <span class="name">Output Volume</span>
          <VolumeSlider volume={settings.volume} muted={settings.muted} amplified={prefs.overamplify} onchange={updateSettings} />
        </div>
        <div class="adw-row scale-row">
          <span class="name">Balance</span>
          <Scale label="Balance" value={prefs.balance} min={-1} max={1} step={0.02} page={0.2} marks={[0]} origin={false} onchange={(balance) => updatePrefs({ balance })} />
        </div>
        <SwitchRow title="Overamplification" subtitle="Allow volume to exceed 100%, with reduced sound quality" checked={prefs.overamplify} activatable={false} onchange={overamplify} />
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading">Input</h2>
      <div class="adw-boxed-list"><div class="adw-row"><span class="titles">Input Device</span><span class="none">No Input Devices</span></div></div>
    </div>
    <div class="adw-group">
      <h2 class="heading">Sounds</h2>
      <div class="adw-boxed-list">
        <ListRow title="Volume Levels" onactivate={() => (page = 'levels')} />
        <ListRow title="Alert Sound" value={ALERTS.find(([id]) => id === prefs.alertSound)?.[1] ?? 'Unknown'} onactivate={() => (page = 'alert')} />
        <SwitchRow title="Startup Sound" checked={prefs.startupSound} onchange={(startupSound) => updatePrefs({ startupSound })} />
      </div>
    </div>
  </PreferencesPage>
</Panel>

{#if page === 'levels'}
  <Panel title="Volume Levels" from="Sound" onback={() => (page = null)}>
    <PreferencesPage>
      <div class="adw-group">
        <h2 class="heading">Outputs</h2>
        <div class="adw-boxed-list">
          <div class="adw-row stream">
            <img src={systemSounds} srcset={`${systemSounds} 1x, ${systemSounds2x} 2x`} alt="" width="32" height="32" draggable="false" />
            <span class="stream-name">System Sounds</span>
            <VolumeSlider volume={prefs.systemVolume} muted={prefs.systemMuted} onchange={(to) => updatePrefs({ systemVolume: to.volume, systemMuted: to.muted })} />
            <span class="stream-level"><LevelBar value={0} label="Level" /></span>
          </div>
        </div>
      </div>
    </PreferencesPage>
  </Panel>
{:else if page === 'alert'}
  <Panel title="Alert Sound" from="Sound" onback={() => (page = null)}>
    <PreferencesPage>
      <div class="adw-group">
        <div class="adw-boxed-list" role="radiogroup" aria-label="Alert Sound">
          {#each ALERTS as [id, name, file] (id)}
            <RadioRow title={name} checked={prefs.alertSound === id} onselect={() => choose(id, file)} />
          {/each}
        </div>
      </div>
    </PreferencesPage>
  </Panel>
{/if}

<style>
  .header { display: flex; align-items: center; gap: 24px; min-height: 34px; }
  .header .heading { flex: 1; margin: 0; font-size: 1em; line-height: 18px; font-weight: bold; }
  .level { width: 40px; }
  .scale-row { gap: 12px; padding: 14px; min-height: 0; }
  .name { flex: none; width: 101px; } /* size group: as wide as "Output Volume" */
  .stream { min-height: 62px; } /* cc-stream-row.blp */
  .stream-name { margin-right: 6px; } /* 12px, with the row's gap */
  .stream-level { width: 32px; margin-left: 6px; }
  .none { opacity: .55; }
</style>
