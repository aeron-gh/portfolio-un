<svelte:options css="injected" />

<script lang="ts">
  // cc-ua-typing-page.blp and .c. The sliders for a speed run from slow to fast, over a time that gets shorter.
  import { access, updateAccess } from '../../system/access.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import ExpanderRow from '../adw/ExpanderRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import ScaleRow from './ScaleRow.svelte';

  let { onback }: { onback: () => void } = $props();
  const SHORT = ['Short', '', 'Long'];
  const SLOW = ['Slow', '', 'Fast'];
</script>

<Panel title="Typing" from="Accessibility" {onback}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      <SwitchRow title="Screen Keyboard" subtitle="Use the on-screen keyboard to type in input fields" checked={access.screenKeyboard} onchange={(screenKeyboard) => updateAccess({ screenKeyboard })} />
      <SwitchRow title="Enable by Keyboard" subtitle="Turn accessibility features on or off using the keyboard" checked={access.byKeyboard} onchange={(byKeyboard) => updateAccess({ byKeyboard })} />
    </div>
    <Group title="Text Cursor">
      <div class="adw-boxed-list">
        <SwitchRow title="Cursor Blinking" subtitle="Change if the cursor blinks in text fields" checked={access.cursorBlink} onchange={(cursorBlink) => updateAccess({ cursorBlink })} />
        <ScaleRow title="Blink Speed" value={-access.cursorBlinkTime} min={-2500} max={-100} step={200} page={200} marks={[-2500, -1200, -100]} markText={SLOW} onchange={(v) => updateAccess({ cursorBlinkTime: -v })} />
        <EntryRow joined title="Test Entry" />
      </div>
    </Group>
    <Group title="Typing Assist">
      <div class="adw-boxed-list">
        <ExpanderRow title="Repeat Keys" subtitle="Key presses repeat when the key is held down" on={access.repeatKeys} onchange={(repeatKeys) => updateAccess({ repeatKeys })}>
          <ScaleRow title="Speed" value={-access.repeatInterval} min={-110} max={-1.5} step={1} page={1} marks={[-110, -30, -0.5]} markText={SLOW} onchange={(v) => updateAccess({ repeatInterval: -v })} />
          <ScaleRow title="Delay" value={access.repeatDelay} min={100} max={2000} step={10} page={10} marks={[100, 500, 2000]} markText={SHORT} onchange={(repeatDelay) => updateAccess({ repeatDelay })} />
        </ExpanderRow>
        <ExpanderRow title="Sticky Keys" subtitle="Sequences of modifier keys act as a key combination" on={access.stickyKeys} onchange={(stickyKeys) => updateAccess({ stickyKeys })}>
          <SwitchRow title="Disable if two keys are pressed together" checked={access.stickyTwoKeysOff} onchange={(stickyTwoKeysOff) => updateAccess({ stickyTwoKeysOff })} />
          <SwitchRow title="Beep when modifier key is pressed" checked={access.stickyBeep} onchange={(stickyBeep) => updateAccess({ stickyBeep })} />
        </ExpanderRow>
        <ExpanderRow title="Slow Keys" subtitle="Delay between when a key is pressed and when it is accepted" on={access.slowKeys} onchange={(slowKeys) => updateAccess({ slowKeys })}>
          <ScaleRow title="Acceptance Delay" value={access.slowDelay} max={500} step={10} page={10} marks={[0, 300, 500]} markText={SHORT} onchange={(slowDelay) => updateAccess({ slowDelay })} />
          <SwitchRow title="Beep when a key is pressed" checked={access.slowBeepPress} onchange={(slowBeepPress) => updateAccess({ slowBeepPress })} />
          <SwitchRow title="Beep when a key is accepted" checked={access.slowBeepAccept} onchange={(slowBeepAccept) => updateAccess({ slowBeepAccept })} />
          <SwitchRow title="Beep when a key is rejected" checked={access.slowBeepReject} onchange={(slowBeepReject) => updateAccess({ slowBeepReject })} />
        </ExpanderRow>
        <ExpanderRow title="Bounce Keys" subtitle="Ignore fast duplicate keypresses" on={access.bounceKeys} onchange={(bounceKeys) => updateAccess({ bounceKeys })}>
          <ScaleRow title="Acceptance Delay" value={access.bounceDelay} max={900} step={10} page={10} marks={[0, 300, 900]} markText={SHORT} onchange={(bounceDelay) => updateAccess({ bounceDelay })} />
          <SwitchRow title="Beep when a key is rejected" checked={access.bounceBeepReject} onchange={(bounceBeepReject) => updateAccess({ bounceBeepReject })} />
        </ExpanderRow>
      </div>
    </Group>
  </PreferencesPage>
</Panel>
