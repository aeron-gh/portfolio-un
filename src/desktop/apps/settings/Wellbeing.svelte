<svelte:options css="injected" />

<script lang="ts">
  // The Wellbeing page: cc-wellbeing-panel.blp and .c. Its banner for parental controls needs an app Ubuntu does not bring.
  import ComboRow from '../adw/ComboRow.svelte';
  import Popover from '../adw/Popover.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import more from './art/view-more-symbolic.svg?url';
  import hourglass from './art/org.gnome.Settings-screen-time-symbolic.svg?url';
  import DurationRow from './DurationRow.svelte';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { clampLimit, durationText, schedules } from './wellbeing';

  let button = $state<HTMLElement>();
  let asking = $state(false);
  const list = $derived(schedules({ length: prefs.movementLength, every: prefs.movementEvery }));
  const chosen = $derived(list.findIndex((s) => s.length === prefs.movementLength && s.every === prefs.movementEvery));

  function disable() {
    asking = false;
    updatePrefs({ screenTime: false, dailyLimit: false }); // update_screen_time_limits_enabled
  }
</script>

{#snippet columns(length: string, slash: string, every: string)}
  <span class="length">{length}</span><span class="slash">{slash}</span><span class="every">{every}</span>
{/snippet}

<Panel title="Wellbeing">
  <PreferencesPage>
    <Group title="Screen Time">
      {#snippet suffix()}
        {#if prefs.screenTime}
          <button bind:this={button} class="adw-button flat image" aria-label="More Information" title="More Information" aria-expanded={asking} onclick={() => (asking = !asking)}>
            <span class="sym" style:--icon={`url(${more})`}></span>
          </button>
        {/if}
      {/snippet}
      <div class="adw-boxed-list">
        {#if prefs.screenTime}
          <!-- ponytail: the bar chart Ubuntu draws after some days of use is not built -->
          <div class="status">
            <StatusPage compact icon={hourglass} title="Screen Time Unavailable" description="Screen time information will appear here after a period of usage" />
          </div>
        {:else}
          <div class="status off">
            <StatusPage compact icon={hourglass} title="Screen Time Recording Disabled" description="Enable recording to view screen usage history">
              <button class="adw-button text pill" onclick={() => updatePrefs({ screenTime: true })}>Enable</button>
            </StatusPage>
          </div>
        {/if}
      </div>
    </Group>
    <Group title="Screen Limits">
      <div class="adw-boxed-list">
        <SwitchRow title="Screen Time Limit" checked={prefs.dailyLimit} disabled={!prefs.screenTime} onchange={(dailyLimit) => updatePrefs({ dailyLimit })} />
        <DurationRow title="Daily Limit" minutes={clampLimit(prefs.dailyLimitLength)} disabled={!prefs.dailyLimit} onchange={(dailyLimitLength) => updatePrefs({ dailyLimitLength })} />
        <SwitchRow
          title="Grayscale" subtitle="Black and white screen for screen limits"
          checked={prefs.limitGrayscale} disabled={!prefs.dailyLimit} onchange={(limitGrayscale) => updatePrefs({ limitGrayscale })}
        />
      </div>
    </Group>
    <Group title="Break Reminders">
      <div class="adw-boxed-list">
        <SwitchRow
          title="Eyesight Reminders" subtitle="Reminders to look away from the screen"
          checked={prefs.eyesightBreaks} onchange={(eyesightBreaks) => updatePrefs({ eyesightBreaks })}
        />
        <SwitchRow
          title="Movement Reminders" subtitle="Reminders to move around"
          checked={prefs.movementBreaks} onchange={(movementBreaks) => updatePrefs({ movementBreaks })}
        />
        <ComboRow
          title="Movement Break Schedule" disabled={!prefs.movementBreaks}
          items={list.map((s) => `${durationText(s.length)} / ${durationText(s.every)}`)}
          bind:selected={() => chosen, (i) => updatePrefs({ movementLength: list[i].length, movementEvery: list[i].every })}
        >
          {#snippet value()}<span class="now">{@render columns(durationText(prefs.movementLength), '/', durationText(prefs.movementEvery))}</span>{/snippet}
          {#snippet header()}<div class="head" aria-hidden="true">{@render columns('Duration', '', 'Interval')}</div>{/snippet}
          {#snippet item(i)}<span class="line">{@render columns(durationText(list[i].length), '', durationText(list[i].every))}</span>{/snippet}
        </ComboRow>
        <SwitchRow
          title="Sounds" subtitle="Play a sound when a break ends"
          checked={prefs.breakSounds} disabled={!prefs.eyesightBreaks && !prefs.movementBreaks} onchange={(breakSounds) => updatePrefs({ breakSounds })}
        />
      </div>
    </Group>
  </PreferencesPage>
</Panel>
{#if asking && button}
  <Popover anchor={button} label="More Information" onclose={() => (asking = false)}>
    <div class="ask">
      <p>Disabling screen time recording stops screen time data from being saved. This data is never shared outside this device.</p>
      <button class="adw-button text destructive" onclick={disable}>Disable Screen Time</button>
    </div>
  </Popover>
{/if}

<style>
  .status { display: flex; box-sizing: border-box; height: 244px; padding: 2px 3px 2px 1px; } /* height-request 240 in a row, and GTK rounds its middle down */
  .off { height: 304px; }
  .now, .line, .head { display: flex; }
  /* The two size groups: every length is as wide as the widest, and so is every interval. */
  .length { width: 65px; }
  .every { width: 74px; }
  .now .length { text-align: right; }
  .now .slash { width: 13px; text-align: center; }
  .line { gap: 18px; margin-right: 12px; }
  .line .slash, .head .slash { display: none; }
  .head { gap: 20px; padding: 6px 16px; font-weight: bold; line-height: 18px; } /* listview > header, and its box 14px in */
  .ask { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 12px; }
  .ask p { margin: 0 -1px; width: 264px; text-align: center; line-height: calc(53px / 3); } /* as wide as its longest line */
  .ask button { min-width: 174px; }
</style>
