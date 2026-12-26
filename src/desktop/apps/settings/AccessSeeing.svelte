<svelte:options css="injected" />

<script lang="ts">
  // cc-ua-seeing-page.blp and .c, with cc-cursor-size-page.blp.
  import { access, updateAccess } from '../../system/access.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import CursorSize, { SIZES } from './CursorSize.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import TextSize from './TextSize.svelte';

  let { onback }: { onback: () => void } = $props();
  let sizing = $state(false);
  let cursors = $state(false);
</script>

{#snippet dialogs()}{#if sizing}<TextSize onclose={() => (sizing = false)} />{/if}{/snippet}
<Panel title="Seeing" from="Accessibility" covered={cursors} {dialogs} {onback}>
  <PreferencesPage>
    <div class="separate">
      <div class="adw-boxed-list">
        <SwitchRow title="Screen Reader" subtitle="The screen reader reads displayed text as you move the focus" checked={access.screenReader} onchange={(screenReader) => updateAccess({ screenReader })} />
      </div>
      <!-- ponytail: this opens the window of another program, Orca, which is not built -->
      <ButtonRow title="Configure" external disabled={!access.screenReader} />
    </div>
    <div class="adw-boxed-list">
      <SwitchRow title="High Contrast" subtitle="Increase color contrast of foreground and background interface elements" checked={access.highContrast} onchange={(highContrast) => updateAccess({ highContrast })} />
      <SwitchRow title="On/Off Shapes" subtitle="Use shapes to indicate state in addition to or instead of color" checked={access.statusShapes} onchange={(statusShapes) => updateAccess({ statusShapes })} />
      <SwitchRow title="Reduced Motion" subtitle="Toggle reduced motion animations throughout the user interface" checked={access.reducedMotion} onchange={(reducedMotion) => updateAccess({ reducedMotion })} />
      <ListRow title="Text Size" value={access.textScale > 1 ? 'Large' : 'Default'} onactivate={() => (sizing = true)} />
      <ListRow title="Cursor Size" subtitle="Increase the size of the cursor" value={SIZES.find(([size]) => size === access.cursorSize)?.[1] ?? `${access.cursorSize} pixels`} onactivate={() => (cursors = true)} />
      <SwitchRow title="Sound Keys" subtitle="Beep when Num Lock or Caps Lock are turned on or off" checked={access.soundKeys} onchange={(soundKeys) => updateAccess({ soundKeys })} />
      <SwitchRow title="Always Show Scrollbars" subtitle="Make scrollbars always visible" checked={access.scrollbars} onchange={(scrollbars) => updateAccess({ scrollbars })} />
    </div>
  </PreferencesPage>
</Panel>
{#if cursors}<CursorSize onback={() => (cursors = false)} />{/if}

<style>
  .separate { display: flex; flex-direction: column; gap: 12px; } /* boxed-list-separate */
</style>
