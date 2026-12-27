<script lang="ts">
  import { batteryLabel } from '../system/battery';
  import { formatClock } from '../system/clock';
  import { inUse } from '../system/locale.svelte';
  import { devices, watchDevices } from '../system/devices.svelte';
  import { settings, wallNow } from '../system/settings.svelte';
  import { icon } from '../icons';
  import { overview, toggleOverview } from './overview.svelte';
  import type { Component } from 'svelte';
  import { prefs } from '../system/prefs.svelte';
  import { loadDateMenu, loadQuickSettings, loadStatusMenus } from './surfaces';
  import { closePanel, greeter, hoverPanel, panel, togglePanel } from './panel.svelte';
  import { statusIcons } from './status';
  import { unseen } from '../system/notifications.svelte';
  import { session } from '../system/session.svelte';
  import { workspaceCount } from '../wm/windows';
  import { middleShift, wm } from '../wm/wm.svelte';

  let { mode }: { mode: 'login' | 'session' | 'lock' } = $props();

  let tick = $state(0);
  const now = $derived((tick, wallNow()));
  // The login screen has clock settings of its own: the date and the time.
  const parts = $derived(mode === 'session' ? { weekday: settings.clockWeekday, date: settings.clockDate, seconds: settings.clockSeconds } : {});
  const clock = $derived(formatClock(now, settings.clock24, inUse.tag, parts));
  // Night Light and Do Not Disturb belong to the logged-in user; the login screen has its own (off).
  const icons = $derived(statusIcons({ ...settings, nightLight: mode !== 'login' && devices.nightLight, dnd: mode === 'login' ? greeter.dnd : settings.dnd, online: devices.online, battery: devices.battery }));
  const open = $derived(mode === session.state ? panel.open : null); // under the lock screen there is a second bar
  const qsOpen = $derived(open === 'quick-settings');
  const dmOpen = $derived(open === 'date-menu');
  // The dot by the clock: notifications nobody has seen, hidden while Do Not Disturb is on.
  const dot = $derived(mode === 'session' && !settings.dnd && unseen() > 0);
  const count = $derived(workspaceCount(wm));
  // panel.js: the active dot grows 3.625× (≤2 workspaces), 3.25× (≤5), 2.75× (more).
  const grow = $derived(count <= 2 ? 3.625 : count <= 5 ? 3.25 : 2.75);

  $effect(() => {
    const t = setInterval(() => tick++, 1000);
    return () => clearInterval(t);
  });
  $effect(() => watchDevices());
  // The keyboard layouts have a button when there are two or more, Accessibility once it was used.
  const more = $derived(prefs.access || prefs.sources.includes(','));
  let StatusMenus = $state.raw<Component | null>(null);
  let QuickSettings = $state.raw<Component | null>(null);
  let DateMenu = $state.raw<Component | null>(null);
  $effect(() => {
    if (more && !StatusMenus) loadStatusMenus().then((m) => (StatusMenus = m.default)).catch(() => {});
  });
  $effect(() => {
    if (dmOpen && !DateMenu) loadDateMenu().then((m) => (DateMenu = m.default)).catch(closePanel);
    else if (open && !dmOpen && !QuickSettings) loadQuickSettings().then((m) => (QuickSettings = m.default)).catch(closePanel);
  });
</script>

<div class="panel" class:clear={mode !== 'session'} role="banner" style:--shift={mode === 'session' ? `${middleShift()}px` : '0px'} onmousedown={(e) => e.preventDefault()}>
  <div class="panel-left">
    {#if mode === 'session'}
      <button class="ws" class:checked={overview.mode !== 'hidden'} aria-label="Activities" aria-pressed={overview.mode !== 'hidden'} onclick={toggleOverview}>
        {#each { length: count } as _, i (i)}<span class="dot" class:active={i === wm.workspace} style:--grow={grow}></span>{/each}
      </button>
    {/if}
  </div>
  {#if mode !== 'lock'}<button
    class="clock-display"
    class:checked={dmOpen}
    aria-label="Date and time"
    aria-expanded={dmOpen}
    data-panel-button="date-menu"
    onclick={() => togglePanel('date-menu')}
    onpointerenter={(e) => hoverPanel('date-menu', e)}
  >
    <span class="indicator-pad" class:show={dot}></span><span class="clock">{clock.bar}</span><span class="sym messages-indicator" class:show={dot} style:--icon={`url(${icon('message-indicator-symbolic')})`}></span>
  </button>{/if}
  <div class="panel-right">
    {#if more && StatusMenus}<StatusMenus />{/if}
    <button
      class="status"
      class:checked={qsOpen}
      aria-label="System menu"
      aria-expanded={qsOpen}
      data-panel-button="quick-settings"
      onclick={() => togglePanel('quick-settings')}
      onpointerenter={(e) => hoverPanel('quick-settings', e)}
    >
      {#each icons as name (name)}<span class="sym" data-icon={name} style:--icon={`url(${icon(name)})`}></span>{/each}
      {#if settings.batteryPercentage}<span class="percentage">{batteryLabel(devices.battery)}</span>{/if}
    </button>
  </div>
</div>
{#if QuickSettings && (qsOpen || open === 'login-access')}<QuickSettings />{/if}
{#if DateMenu && dmOpen}<DateMenu />{/if}

<style>
  .panel {
    position: absolute; inset: 0 0 auto 0; z-index: 50;
    display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
    height: 32px; padding: 0 3px; /* 3px: the panel buttons' transparent border */
    background: var(--panel-bg); color: var(--panel-fg);
  }
  .clear { background: none; color: #fff; }
  .panel-left { justify-self: start; }
  .panel-right { grid-column: 3; justify-self: end; display: flex; }
  .panel :global(button) { height: 26px; padding: 0 9px; /* -natural-hpadding 12px, counted from the outer border */ border-radius: 999px; transition: background-color var(--dur) var(--ease); }
  .panel :global(button:hover) { background: var(--panel-hover); }
  .ws { display: flex; align-items: center; gap: 5px; padding: 0 12px !important; } /* + the dots box's 0.2045em */
  .dot { width: 8px; height: 8px; border-radius: 999px; background: #f2f2f2; opacity: .5; scale: .75; transition: width var(--dur) var(--ease), opacity var(--dur), scale var(--dur); }
  .dot.active { width: calc(8px * var(--grow)); opacity: 1; scale: 1; }
  .ws.checked, .panel :global(.status.checked) { box-shadow: inset 0 0 0 100px rgb(242 242 242 / .28); }
  /* The clock button has no background of its own: the pill is drawn on the time, the unread dot sits beside it. */
  .panel button.clock-display { display: flex; align-items: center; gap: 2px; padding: 0; translate: var(--shift) 0; } /* panel.js: centred in the work area */
  .panel button.clock-display:hover { background: none; }
  .clock { display: flex; align-items: center; height: 100%; padding: 0 .818em; border-radius: 999px; white-space: pre; transition: box-shadow var(--dur) var(--ease); }
  .clock-display:hover .clock, .clock-display:focus-visible .clock { box-shadow: inset 0 0 0 100px var(--panel-hover); }
  .clock-display.checked .clock { box-shadow: inset 0 0 0 100px rgb(242 242 242 / .28); }
  .clock-display.checked:hover .clock { box-shadow: inset 0 0 0 100px rgb(242 242 242 / .32); }
  .messages-indicator, .indicator-pad { display: none; width: 1.091em; height: 1.091em; }
  .messages-indicator.show, .indicator-pad.show { display: inline-block; }
  .status { display: flex; align-items: center; gap: 4px; color: var(--panel-fg); }
  .status .sym { margin: 0 4px; } /* .system-status-icon: 16px icon in a 24px slot */
</style>
