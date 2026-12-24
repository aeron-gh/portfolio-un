<svelte:options css="injected" />

<script lang="ts">
  // The Mouse & Touchpad page: cc-mouse-panel.blp and .c, for a computer that has both. The choices are only kept.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { launch } from '../../wm/wm.svelte';
  import { useWindow } from '../../wm/window-context';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import Scale from '../adw/Scale.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import ToggleGroup from '../adw/ToggleGroup.svelte';
  import ViewSwitcher, { type View } from '../adw/ViewSwitcher.svelte';
  import edge from './art/edge-scroll.webm?url';
  import corner from './art/push-areas.webm?url';
  import anywhere from './art/push-to-click-anywhere.webm?url';
  import twoFinger from './art/scroll-2finger.webm?url';
  import natural from './art/scroll-natural.webm?url';
  import traditional from './art/scroll-traditional.webm?url';
  import tap from './art/tap-to-click.webm?url';
  import touchNatural from './art/touch-scroll-natural.webm?url';
  import touchTraditional from './art/touch-scroll-traditional.webm?url';
  import mouseIcon from './icons/input-mouse-symbolic.svg?url';
  import touchpadIcon from './icons/input-touchpad-symbolic.svg?url';
  import Illustration from './Illustration.svelte';
  import InfoSwitchRow from './InfoSwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import SplitRow, { type Option } from './SplitRow.svelte';

  const VIEWS: View[] = [{ id: 'mouse', title: 'Mouse', icon: mouseIcon }, { id: 'touchpad', title: 'Touchpad', icon: touchpadIcon }];
  const directions = (first: string, second: string): [Option, Option] => [
    { title: 'Traditional', subtitle: 'Scrolling moves the view', video: first },
    { title: 'Natural', subtitle: 'Scrolling moves the content', video: second },
  ];
  const w = useWindow();
  let view = $state('mouse');
  let width = $state(0);
  const narrow = $derived(width > 0 && width <= 500);
  const off = $derived(!prefs.touchpad);

  async function test() {
    const { default: view } = await import('./MouseTest.svelte');
    void launch('settings', undefined, { view, size: { w: 640, h: 526, minW: 360, minH: 200 }, title: 'Test Mouse & Touchpad', parent: w.win.id });
  }
</script>

{#snippet switcher()}<ViewSwitcher views={VIEWS} bind:selected={view} />{/snippet}
{#snippet speed(value: number, disabled: boolean, onchange: (value: number) => void)}
  <div class="adw-row speed" aria-disabled={disabled || undefined}>
    <span class="titles">Pointer Speed</span>
    <Scale label="Pointer Speed" {value} min={-1} max={1} step={0.1} page={0.1} marks={[-1, 0, 1]} markText={['Slow', '', 'Fast']} {disabled} {onchange} />
  </div>
{/snippet}

<Panel title="Mouse & Touchpad" header={narrow ? undefined : switcher} bind:width>
  <div class="view" hidden={view !== 'mouse'}>
    <PreferencesPage>
      <div class="adw-group">
        <h2 class="heading">General</h2>
        <div class="adw-boxed-list">
          <div class="adw-row">
            <span class="titles">Primary Button<span class="subtitle">Order of physical buttons on mice and touchpads</span></span>
            <!-- primary_toggle_right_click_pressed_cb: the other button chooses too, for whoever has just swapped them. -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <span onpointerdown={(e) => e.button === 2 && (e.target as Element).closest('button')?.click()}>
              <ToggleGroup label="Primary Button" labels={['Left', 'Right']} selected={+prefs.leftHanded} onselect={(i) => updatePrefs({ leftHanded: !!i })} />
            </span>
          </div>
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">Mouse</h2>
        <div class="adw-boxed-list">
          {@render speed(prefs.mouseSpeed, false, (mouseSpeed) => updatePrefs({ mouseSpeed }))}
          <InfoSwitchRow
            title="Mouse Acceleration"
            subtitle="Recommended for most users and applications"
            info="Turning mouse acceleration off can allow faster and more precise movements, but can also make the mouse more difficult to use."
            checked={prefs.mouseAcceleration}
            onchange={(mouseAcceleration) => updatePrefs({ mouseAcceleration })}
          />
          <SplitRow title="Scroll Direction" compact={narrow} options={directions(traditional, natural)} second={prefs.mouseNatural} onchange={(mouseNatural) => updatePrefs({ mouseNatural })} />
        </div>
      </div>
      <ButtonRow title="Test Settings" arrow onactivate={test} />
    </PreferencesPage>
  </div>
  <div class="view" hidden={view !== 'touchpad'}>
    <PreferencesPage>
      <div class="adw-boxed-list"><SwitchRow title="Touchpad" checked={prefs.touchpad} onchange={(touchpad) => updatePrefs({ touchpad })} /></div>
      <div class="adw-group">
        <h2 class="heading" class:off>General</h2>
        <div class="adw-boxed-list">
          <SwitchRow title="Disable Touchpad While Typing" disabled={off} checked={prefs.touchpadTypingOff} onchange={(touchpadTypingOff) => updatePrefs({ touchpadTypingOff })} />
          {@render speed(prefs.touchpadSpeed, off, (touchpadSpeed) => updatePrefs({ touchpadSpeed }))}
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading" class:off>Clicking</h2>
        <div class="adw-boxed-list">
          <SplitRow
            title="Secondary Click"
            compact={narrow}
            disabled={off}
            options={[{ title: 'Two Finger Push', subtitle: 'Push anywhere with 2 fingers', video: anywhere }, { title: 'Corner Push', subtitle: 'Push with a single finger in the corner', video: corner }]}
            second={!prefs.touchpadFingers}
            onchange={(second) => updatePrefs({ touchpadFingers: !second })}
          />
        </div>
      </div>
      <div class="adw-boxed-list">
        <SwitchRow title="Tap to Click" subtitle="Quickly touch the touchpad to click" disabled={off} checked={prefs.tapToClick} onchange={(tapToClick) => updatePrefs({ tapToClick })}><Illustration src={tap} film /></SwitchRow>
      </div>
      <div class="adw-group">
        <h2 class="heading" class:off>Scrolling</h2>
        <div class="adw-boxed-list">
          <SplitRow
            title="Scroll Method"
            compact={narrow}
            disabled={off}
            options={[{ title: 'Two Finger', subtitle: 'Drag two fingers on the touchpad', video: twoFinger }, { title: 'Edge', subtitle: 'Drag one finger on the edge', video: edge }]}
            second={!prefs.twoFingerScroll}
            onchange={(second) => updatePrefs({ twoFingerScroll: !second })}
          />
        </div>
      </div>
      <div class="adw-boxed-list">
        <SplitRow title="Scroll Direction" compact={narrow} disabled={off} options={directions(touchTraditional, touchNatural)} second={prefs.touchpadNatural} onchange={(touchpadNatural) => updatePrefs({ touchpadNatural })} />
      </div>
      <ButtonRow title="Test Settings" arrow disabled={off} onactivate={test} />
    </PreferencesPage>
  </div>
  {#if narrow}<div class="bar"><ViewSwitcher views={VIEWS} bind:selected={view} narrow /></div>{/if}
</Panel>

<style>
  .view { display: flex; flex: 1; flex-direction: column; min-height: 0; }
  .view[hidden] { display: none; }
  /* Both take half of the room that is left, and the scale is 85px wide by itself. */
  .speed > .titles { flex-basis: auto; }
  .speed > :global(.scale) { flex-basis: 85px; }
  .off { opacity: .5; }
  .bar { flex: none; display: grid; justify-content: center; padding: 6px 10px; }
</style>
