<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Slider from './Slider.svelte';
  import { icon } from './panel-icons';
  import { systemAction, type SystemAction } from '../system/actions';
  import { batteryIcon, batteryLabel } from '../system/battery';
  import { devices } from '../system/devices.svelte';
  import { openLayer, type Layer } from '../system/layers.svelte';
  import { dispatch, session } from '../system/session.svelte';
  import type { PowerMode } from '../system/settings';
  import { updateLook } from '../system/look';
  import { currentStyle, settings, updateSettings } from '../system/settings.svelte';
  import { launch } from '../wm/wm.svelte';
  import { hideOverview } from './overview.svelte';
  import { closePanel, greeter, panel } from './panel.svelte';
  import { MAX_AMPLIFIED, PROFILES, powerModeClick, profileOf, setRadio, toggleMute, type Radios } from './quick-settings';
  import { prefs } from '../system/prefs.svelte';
  import { volumeIcon, wifiIcon } from './status';
  let layer: Layer | undefined;

  const name = panel.open; // the login screen's accessibility button opens tiles only
  const screen = session.state;
  const allowSettings = screen === 'session'; // sessionMode.js

  type MenuId = 'power' | 'wifi' | 'bluetooth' | 'power-mode';
  type Row =
    | { kind: 'item'; id: string; label: string; icon?: string; ornament?: 'check' | 'none'; secure?: boolean; selected?: boolean; run?: () => void }
    | { kind: 'separator' };
  type Menu = { icon: string; title: string; active: boolean; rows: Row[]; placeholder?: string };
  type Tile = { id: string; title: string; subtitle?: string | null; icon: string; checked: boolean; toggle: () => void; menu?: MenuId; menuLabel?: string };

  let box = $state<HTMLElement>();
  let menuEl = $state<HTMLElement>();
  let open = $state<{ id: MenuId; row: string; top: number; from: HTMLElement } | null>(null);
  let closing = $state(false);
  let menuH = $state(0);
  const dark = $derived(currentStyle() === 'dark');
  const radios = $derived<Radios>({ wifi: settings.wifi, bluetooth: settings.bluetooth, airplane: settings.airplane });

  const radio = (which: keyof Radios, on: boolean) => updateSettings(setRadio(radios, which, on));
  function setPowerMode(mode: PowerMode) {
    updateSettings(mode === 'balanced' ? { powerMode: mode } : { powerMode: mode, lastPowerMode: mode });
  }
  function setVolume(v: number) {
    const volume = Math.round(v * 100);
    updateSettings(volume < 1 ? { volume: 0, muted: true } : { volume, muted: false });
  }
  /** addSettingsAction in popupMenu.js. */
  function openSettings(page?: string) {
    hideOverview();
    closePanel();
    void launch('settings', page && { page });
  }
  function act(action: SystemAction) {
    closePanel();
    systemAction(action);
  }

  /** At the login screen, a switch of its user. */
  const own = (id: string, checked: boolean, toggle: () => void) =>
    screen === 'login' ? { id, checked: !!greeter[id], toggle: () => (greeter[id] = !greeter[id]) } : { id, checked, toggle };
  const ACCESS = [ // loginDialog.js, A11yMenuButton
    ['High Contrast', 'accessibility-high-contrast'], ['Zoom', 'accessibility-zoom'], ['Large Text', 'accessibility-large-text'],
    ['Screen Reader', 'accessibility-screen-reader'], ['Screen Keyboard', 'input-keyboard'], ['Visual Alerts', 'accessibility-visual-alerts'],
    ['Sticky Keys', 'accessibility-sticky-keys'], ['Slow Keys', 'accessibility-slow-keys'], ['Bounce Keys', 'accessibility-bounce-keys'],
    ['Mouse Keys', 'accessibility-mouse-keys'],
  ];

  const tiles: Tile[] = $derived(name === 'login-access' ? ACCESS.map(([title, i]) => ({ title, icon: `${i}-symbolic`, ...own(title, false, () => {}) })) : [
    {
      id: 'wifi', title: 'Wi-Fi', subtitle: settings.wifi ? 'Home' : null, icon: wifiIcon(settings.wifi, devices.online),
      checked: settings.wifi, toggle: () => radio('wifi', !settings.wifi), menu: 'wifi', menuLabel: 'Open Wi–Fi menu',
    },
    {
      id: 'bluetooth', title: 'Bluetooth', icon: settings.bluetooth ? 'bluetooth-active-symbolic' : 'bluetooth-disabled-symbolic',
      checked: settings.bluetooth, toggle: () => radio('bluetooth', !settings.bluetooth), menu: 'bluetooth', menuLabel: 'Open Bluetooth menu',
    },
    {
      id: 'power-mode', title: 'Power Mode', subtitle: profileOf(settings.powerMode).name, icon: profileOf(settings.powerMode).icon,
      checked: settings.powerMode !== 'balanced', toggle: () => setPowerMode(powerModeClick(settings.powerMode, settings.lastPowerMode)),
      menu: 'power-mode', menuLabel: 'Open power profiles menu',
    },
    { title: 'Night Light', icon: 'night-light-symbolic', ...own('night-light', settings.nightLight, () => updateSettings({ nightLight: !settings.nightLight })) },
    { title: 'Dark Style', icon: 'dark-mode-symbolic', ...own('dark-style', dark, () => updateLook({ style: dark ? 'light' : 'dark' })) },
    { title: 'Do Not Disturb', icon: 'notifications-disabled-symbolic', ...own('dnd', settings.dnd, () => updateSettings({ dnd: !settings.dnd })) },
    { id: 'airplane', title: 'Airplane Mode', icon: 'airplane-mode-symbolic', checked: settings.airplane, toggle: () => radio('airplane', !settings.airplane) },
  ]);

  /** addSettingsAction in popupMenu.js: only where Settings may open. */
  const more = (id: string, label: string, page: string): Row[] =>
    allowSettings ? [{ kind: 'separator' }, { kind: 'item', id, label, run: () => openSettings(page) }] : [];

  const menus: Record<MenuId, Menu> = $derived({
    power: {
      icon: 'system-shutdown-symbolic', title: 'Power Off', active: false,
      rows: [
        { kind: 'item', id: 'suspend', label: 'Suspend', run: () => act('suspend') },
        ...(screen === 'lock' ? [] : [
          { kind: 'item' as const, id: 'restart', label: 'Restart…', run: () => act('restart') },
          { kind: 'item' as const, id: 'power-off', label: 'Power Off…', run: () => act('power-off') },
        ]),
        ...(allowSettings ? [{ kind: 'separator' as const }, { kind: 'item' as const, id: 'log-out', label: 'Log Out…', run: () => act('log-out') }] : []),
      ],
    },
    wifi: {
      icon: 'network-wireless-symbolic', title: 'Wi–Fi', active: settings.wifi,
      rows: [
        ...(settings.wifi ? [{ kind: 'item' as const, id: 'home', label: 'Home', icon: 'network-wireless-signal-excellent-symbolic', secure: true, selected: true }] : []),
        ...more('all-networks', 'All Networks', 'wifi'),
      ],
    },
    bluetooth: {
      icon: 'bluetooth-active-symbolic', title: 'Bluetooth', active: settings.bluetooth,
      placeholder: settings.bluetooth ? 'No available or connected devices' : 'Turn on Bluetooth to connect to devices',
      rows: more('bluetooth-settings', 'Bluetooth Settings', 'bluetooth'),
    },
    'power-mode': {
      icon: 'power-profile-balanced-symbolic', title: 'Power Mode', active: settings.powerMode !== 'balanced',
      rows: [
        ...PROFILES.map((p) => ({ kind: 'item' as const, id: p.id, label: p.name, icon: p.icon, ornament: p.id === settings.powerMode ? ('check' as const) : ('none' as const), run: () => setPowerMode(p.id) })),
        ...more('power-settings', 'Power Settings', 'power'),
      ],
    },
  });

  // quickSettings.js: a menu opens under its row, across the grid, and pushes the later rows down.
  function toggleMenu(id: MenuId, from: HTMLElement, byKey: boolean) {
    if (open?.id === id) return closeMenu();
    const row = from.closest<HTMLElement>('[data-row]')!;
    open = { id, row: row.dataset.row!, top: row.offsetTop + row.offsetHeight, from };
    closing = false;
    if (byKey) tick().then(() => menuEl?.querySelector<HTMLElement>('.item')?.focus());
  }
  function closeMenu() {
    if (open) closing = true;
  }
  function closed() {
    if (!closing) return;
    const from = open?.from;
    open = null;
    closing = false;
    from?.focus();
  }
  $effect(() => {
    menuH = open && menuEl ? menuEl.offsetHeight : 0;
  });
  const pairs = $derived(tiles.reduce<Tile[][]>((rows, t, i) => (i % 2 ? rows[rows.length - 1].push(t) : rows.push([t]), rows), []));

  onMount(() => {
    layer = openLayer();
    box!.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!box?.contains(t) && !t.closest?.(`[data-panel-button="${name}"]`)) closePanel();
    };
    // Added at once: the opening click is already over, and Chromium can run the next click before a timer.
    addEventListener('pointerdown', away, true);
    return () => {
      layer?.close();
      removeEventListener('pointerdown', away, true);
    };
  });

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (open) closeMenu();
      else closePanel();
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && menuEl?.contains(document.activeElement)) {
      const items = [...menuEl.querySelectorAll<HTMLElement>('.item')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<!-- The room a menu takes under its row: it grows, then the menu fades in. -->
{#snippet space(row: string)}
  {#if open?.row === row}
    <div class="menu-space" class:closing style:--h="{menuH + 12}px" onanimationend={closed}></div>
  {/if}
{/snippet}

<div class="quick-settings" class:tiles={name === 'login-access'} bind:this={box} role="dialog" aria-label={name === 'login-access' ? 'Accessibility' : 'System'} tabindex="-1" onkeydown={onkey}>
  <div class="qs-panel" class:dim={open && !closing}>
    <div class="grid">
      {#if name !== 'login-access'}
        <div class="system" data-row="system">
          <button class="battery" disabled={!allowSettings} onclick={() => openSettings('power')}>
            <span class="sym" style:--icon={`url(${icon(batteryIcon(devices.battery))})`}></span>{batteryLabel(devices.battery)}
          </button>
          <span class="spacer"></span>
          <!-- ponytail: the screenshot tool is not built, the panel only closes -->
          {#if screen !== 'login'}<button class="round" aria-label="Take Screenshot" onclick={closePanel}>
            <span class="sym" style:--icon={`url(${icon('screenshooter-symbolic')})`}></span>
          </button>{/if}
          {#if allowSettings}<button class="round" aria-label="Settings" onclick={() => openSettings()}>
            <span class="sym" style:--icon={`url(${icon('org.gnome.Settings-symbolic')})`}></span>
          </button>
          <button class="round" aria-label="Lock Screen" onclick={() => { closePanel(); dispatch('lock'); }}>
            <span class="sym" style:--icon={`url(${icon('system-lock-screen-symbolic')})`}></span>
          </button>{/if}
          <button class="round" aria-label="Power Off Menu" aria-expanded={open?.id === 'power'} onclick={(e) => toggleMenu('power', e.currentTarget, e.detail === 0)}>
            <span class="sym" style:--icon={`url(${icon('system-shutdown-symbolic')})`}></span>
          </button>
        </div>
        {@render space('system')}
        <div class="slider-row">
          <button class="slider-icon" aria-label={settings.muted ? 'Unmute' : 'Mute'} onclick={() => updateSettings(toggleMute(settings))}>
            <span class="sym" style:--icon={`url(${icon(volumeIcon(settings.volume, settings.muted))})`}></span>
          </button>
          <Slider value={settings.muted ? 0 : settings.volume / 100} max={prefs.overamplify ? MAX_AMPLIFIED : 1} label="Volume" onchange={setVolume} />
        </div>
        <div class="slider-row">
          <span class="slider-icon"><span class="sym" style:--icon={`url(${icon('display-brightness-symbolic')})`}></span></span>
          <Slider value={settings.brightness / 100} label="Brightness" onchange={(v) => updateSettings({ brightness: Math.round(v * 100) })} />
        </div>
      {/if}
      {#each pairs as pair, ri (ri)}
        <div class="tile-row" data-row="tiles-{ri}">
          {#each pair as t (t.id)}
            <div class="tile" class:checked={t.checked} class:has-menu={!!t.menu} data-tile={t.id}>
              <button class="tile-main" role="switch" aria-checked={t.checked} onclick={t.toggle}>
                <span class="sym" style:--icon={`url(${icon(t.icon)})`}></span>
                <span class="text"><span class="title">{t.title}</span>{#if t.subtitle}<span class="subtitle">{t.subtitle}</span>{/if}</span>
              </button>
              {#if t.menu}
                <span class="sep"></span>
                <button class="arrow" aria-label={t.menuLabel} aria-expanded={open?.id === t.menu} onclick={(e) => toggleMenu(t.menu!, e.currentTarget, e.detail === 0)}>
                  <span class="sym" style:--icon={`url(${icon('go-next-symbolic')})`}></span>
                </button>
              {/if}
            </div>
          {/each}
        </div>
        {@render space(`tiles-${ri}`)}
      {/each}
    </div>
  </div>
  {#if open}
    <!-- While a tile menu is open the rest of the panel is dimmed and inactive: a click there only closes the menu. -->
    <div class="catcher" role="presentation" onclick={closeMenu}></div>
    {@const m = menus[open.id]}
    <div class="menu" class:closing bind:this={menuEl} role="menu" aria-label={m.title} style:top={`${19 + open.top + 12}px`}>
      <div class="header">
        <span class="header-icon" class:active={m.active}><span class="sym" style:--icon={`url(${icon(m.icon)})`}></span></span>
        <span class="header-title">{m.title}</span>
      </div>
      {#if m.placeholder}<p class="placeholder">{m.placeholder}</p>{/if}
      {#each m.rows as r, i (i)}
        {#if r.kind === 'separator'}
          <div class="separator" role="separator"></div>
        {:else}
          <button class="item" role={r.ornament ? 'menuitemradio' : 'menuitem'} aria-checked={r.ornament ? r.ornament === 'check' : undefined} data-id={r.id} onclick={() => r.run?.()}>
            {#if r.icon}
              <span class="item-icon">
                <span class="sym" style:--icon={`url(${icon(r.icon)})`}></span>
                {#if r.secure}<span class="sym secure" style:--icon={`url(${icon('network-wireless-encrypted-symbolic')})`}></span>{/if}
              </span>
            {/if}
            <span class="label">{r.label}</span>
            <!-- popupMenu.js PopupImageMenuItem: the ornament goes after the label -->
            {#if r.ornament === 'check'}<span class="sym" style:--icon={`url(${icon('ornament-check-symbolic')})`}></span>{/if}
            {#if r.selected}<span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}
          </button>
        {/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  /* .quick-settings, .quick-toggle, .quick-toggle-menu and friends in the compiled Yaru shell CSS. */
  .quick-settings {
    position: fixed; top: 38px; right: 6px; z-index: 300; width: 402px; max-width: calc(100vw - 12px);
    color: var(--pop-fg); outline: none; transform-origin: 100% 0; animation: qs-in 150ms var(--ease) both;
  }
  .tiles { top: auto; bottom: 86px; transform-origin: 100% 100%; } /* over the login screen's button */
  .qs-panel {
    padding: 18px; border: 1px solid var(--pop-border); border-radius: var(--pop-radius);
    background: var(--pop-bg); box-shadow: var(--pop-shadow); transition: filter 400ms var(--ease);
  }
  .qs-panel.dim { filter: brightness(.6); }
  .catcher { position: absolute; inset: 0; }
  .grid { position: relative; display: flex; flex-direction: column; gap: 12px; }
  .system, .slider-row { display: flex; align-items: center; }
  .system { gap: 12px; height: 38px; }
  .tile-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  /* Pulled up over the row gap, so at height 0 nothing moves. */
  .menu-space { flex: none; margin-top: -12px; height: var(--h); animation: space-in 200ms var(--ease) both; } /* --h: menu + 12px */
  .menu-space.closing { animation: space-out 200ms 200ms var(--ease) both; } /* the menu fades first, then this shrinks */
  .spacer { flex: 1; }
  .battery { display: flex; align-items: center; gap: 9px; height: 38px; padding: 0 12px 0 15px; border-radius: 16.8px; background: var(--pop-button); font-weight: 500; }
  .round { display: grid; place-items: center; padding: 11px; border-radius: 999px; background: var(--pop-button); }
  .battery:disabled { background: none; }
  .round:hover, .battery:enabled:hover { background: var(--pop-button-hover); }
  .round:active, .battery:enabled:active { background: var(--pop-button-active); }
  .slider-row { gap: 6px; }
  .slider-icon { display: grid; place-items: center; padding: 6px; border-radius: 999px; }
  button.slider-icon:hover { background: var(--pop-button-hover); }
  .tile { display: flex; min-width: 0; min-height: 3.273em; }
  .tile-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; padding: 0 12px 0 15px; border-radius: 16.8px; background: var(--pop-button); text-align: left; }
  .has-menu .tile-main { padding-right: .6135em; border-radius: 16.8px 0 0 16.8px; }
  .tile-main:hover { background: var(--pop-button-hover); }
  .checked .tile-main { background: var(--accent); color: #fff; }
  .checked .tile-main:hover { background: var(--accent-hover); }
  .text { display: grid; min-width: 0; }
  .title, .subtitle, .label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title { font-weight: 500; }
  .subtitle { font-size: .818em; }
  .sep { width: 1px; background: var(--qs-sep); }
  .checked .sep { background: var(--qs-sep-on); }
  .arrow { display: grid; place-items: center; width: 36px; border-radius: 0 16.8px 16.8px 0; background: var(--qs-arrow); }
  .arrow:hover { background: var(--qs-arrow-hover); }
  .checked .arrow { background: var(--qs-arrow-on); color: #fff; }
  .checked .arrow:hover { background: var(--qs-arrow-on-hover); }
  .quick-settings button:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); }
  .menu {
    position: absolute; left: 19px; right: 19px; z-index: 1; padding: .818em; border-radius: 16.8px;
    border: 1px solid var(--qs-menu-border); background: var(--qs-menu-bg); box-shadow: var(--qs-menu-shadow);
    animation: qs-menu-in 400ms var(--ease) both;
  }
  .menu.closing { animation: qs-menu-out 200ms var(--ease) both; }
  .header { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; }
  .header-icon { display: grid; place-items: center; padding: 9px; border-radius: 999px; background: var(--qs-header-icon); }
  .header-icon .sym { width: 1.6365em; height: 1.6365em; }
  .header-icon.active { background: var(--accent); color: #fff; }
  .header-title { align-self: start; margin-top: 7px; font-size: 1.364em; font-weight: 500; }
  .item { display: flex; align-items: center; gap: 6px; width: 100%; padding: 9px 12px; border-radius: 12px; text-align: left; }
  .item:hover, .item:focus-visible { background: color-mix(in srgb, var(--pop-fg) 10%, transparent); box-shadow: none; }
  .item-icon { display: flex; align-items: flex-end; }
  .secure { width: .5455em; height: .5455em; }
  .label { min-width: 0; }
  .separator { height: 1px; margin: 9px 12px; background: color-mix(in srgb, var(--pop-fg) 15%, transparent); }
  :global(:root[data-style='dark']) .separator { background: rgb(255 255 255 / .1); }
  /* .bt-menu-placeholder: 2em 4em of padding, which St rounds to 35 and 69, leaving a 200px box. */
  .placeholder { margin: 0; padding: 35px 69px; text-align: center; font-size: 1.182em; font-weight: 500; color: var(--menu-insensitive); }
  /* boxpointer.js: the panel drops in from its button; quickSettings.js: a tile menu makes room, then fades in. */
  @keyframes qs-in { from { opacity: 0; scale: .96; translate: 0 -6px; } }
  @keyframes qs-menu-in { 0%, 50% { opacity: 0; } }
  @keyframes qs-menu-out { to { opacity: 0; } }
  @keyframes space-in { from { height: 0; } }
  @keyframes space-out { to { height: 0; } }
</style>
