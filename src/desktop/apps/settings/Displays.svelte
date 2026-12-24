<svelte:options css="injected" />

<script lang="ts">
  // The Displays page with one monitor: cc-display-panel.blp and .c, cc-display-settings.blp and .c.
  import { settings } from '../../system/settings.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import ToggleGroup from '../adw/ToggleGroup.svelte';
  import { icon } from '../icons';
  import NightLight from './NightLight.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { resolution, scales } from './texts';

  // The visitor's own screen, in its real pixels.
  const ratio = window.devicePixelRatio || 1;
  const [w, h] = [Math.round(screen.width * ratio), Math.round(screen.height * ratio)];
  const SCALES = scales(w, h);
  const NAMES = w >= h ? ['Landscape', 'Portrait Right', 'Portrait Left', 'Landscape (flipped)'] : ['Portrait', 'Landscape Right', 'Landscape Left', 'Portrait (flipped)'];
  const now = { turn: 0, scale: SCALES.reduce((best, s, i) => (Math.abs(s - ratio) < Math.abs(SCALES[best] - ratio) ? i : best), 0) };

  let turn = $state(now.turn);
  let scale = $state(now.scale);
  let nightLight = $state(false);
  let width = $state(1000);
  // A page cannot turn or scale the visitor's screen, and the real page has words for that: the change cannot be applied.
  const changed = $derived(turn !== now.turn || scale !== now.scale);
  const cancel = () => ([turn, scale] = [now.turn, now.scale]);
  const percent = SCALES.map((s) => `${Math.trunc(s * 100)} %`);
</script>

<svelte:window onkeydowncapture={(e) => changed && e.key === 'Escape' && !document.querySelector('.popover') && cancel()} />

{#snippet cancelButton()}<button class="adw-button text" onclick={cancel}>Cancel</button>{/snippet}
{#snippet applyButton()}<button class="adw-button text suggested" disabled>Apply</button>{/snippet}

<Panel
  title={changed ? 'Changes Cannot be Applied' : 'Displays'}
  subtitle={changed ? 'This could be due to hardware limitations.' : undefined}
  start={changed ? cancelButton : undefined}
  end={changed ? applyButton : undefined}
  controls={!changed}
  covered={nightLight}
  bind:width
>
  <PreferencesPage>
    <div class="adw-group">
      <div class="adw-boxed-list">
        <ComboRow title="Orientation" items={NAMES} bind:selected={turn} />
        <div class="adw-row">
          <span class="titles">Resolution</span>
          <!-- The web font has no ratio sign, so a colon is raised to its place. -->
          <span>{#each resolution(w, h).split('∶') as part, i}{#if i}<i>:</i>{/if}{part}{/each}</span>
        </div>
        <ComboRow title="Refresh Rate" items={['60.00 Hz']} selected={0} />
        {#if SCALES.length > 5 || (SCALES.length > 2 && width <= 500)}
          <ComboRow title="Scale" items={percent} bind:selected={scale} />
        {:else if SCALES.length > 1}
          <div class="adw-row"><span class="titles">Scale</span><ToggleGroup label="Scale" labels={percent} selected={scale} onselect={(i) => (scale = i)} /></div>
        {/if}
      </div>
    </div>
    <div class="adw-group">
      <div class="adw-boxed-list">
        <ListRow title="Night Light" value={settings.nightLight ? 'On' : 'Off'} onactivate={() => (nightLight = true)}>
          {#snippet prefix()}<span class="sym" style:--icon={`url(${icon('night-light-symbolic')})`}></span>{/snippet}
        </ListRow>
      </div>
    </div>
  </PreferencesPage>
</Panel>

{#if nightLight}<NightLight onback={() => (nightLight = false)} />{/if}

<style>
  i { position: relative; top: -2px; font-style: normal; }
</style>
