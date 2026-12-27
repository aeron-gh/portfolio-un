<script module lang="ts">
  // Fetched while the login screen shows, so the icons are there in the session's first frame.
  let DesktopIcons = $state.raw<Component | null>(null);
  if (typeof window !== 'undefined') loadDesktopIcons().then((m) => (DesktopIcons = m.default)).catch(() => {});
</script>

<script lang="ts">
  import TopBar from './TopBar.svelte';
  import WindowLayer from '../wm/WindowLayer.svelte';
  import Dock from './Dock.svelte';
  import Keyboard from './Keyboard.svelte';
  import type SwitcherView from './Switcher.svelte';
  import { switcher } from './switcher.svelte';
  import { onMount, untrack, type Component } from 'svelte';
  import { hideOverview, overview } from './overview.svelte';
  import { loadBanner, loadDateMenu, loadDesktopIcons, loadEndSession, loadHotCorner, loadOverview, loadPolkit, loadQuickSettings, loadSwitcher, prefetchSurfaces } from './surfaces';
  import { loginNotices, notifications, resetNotifications, showNext } from '../system/notifications.svelte';
  import { takeLocale } from '../system/locale.svelte';
  import { prefs } from '../system/prefs.svelte';
  import { safeStorage } from '../system/settings';
  import { fsState } from '../fs/fs.svelte';
  import { closePanel, panel } from './panel.svelte';
  import { leaveFullscreen } from '../system/fullscreen';
  import { endSwitch } from './switcher.svelte';
  import { cancelEndSession, endSession } from '../system/end-session.svelte';
  import { answer, polkit } from '../system/polkit.svelte';
  import { launch, quitAll } from '../wm/wm.svelte';
  import type { AppId } from '../apps/registry';
  import { currentStyle, screenFade, settings } from '../system/settings.svelte';
  import { wallpaper } from '../system/wallpaper.svelte';
  import { openLayer } from '../system/layers.svelte';
  import { session } from '../system/session.svelte';
  import type { Env } from '../env';

  takeLocale(); // this is made anew at each login
  // locked: the lock screen covers the session, so nothing in it may take focus or be read out.
  let { env, locked = false }: { env: Env; locked?: boolean } = $props();
  const picture = $derived(wallpaper(env));
  const placeholder = $derived(settings.wallpaper === null ? `url(${env.placeholders[currentStyle()]})` : 'none');

  // background.js: a new picture shows once it has loaded, over the old one, which stays until the fade is over.
  let shown = $state.raw<string | null>(null);
  let old = $state.raw<string | null>(null);
  let fade = $state(400); // the first picture, over its small copy
  $effect(() => {
    const next = picture;
    if (!next) return;
    const img = new Image();
    let timer: ReturnType<typeof setTimeout> | undefined;
    img.onload = () => {
      if (next === shown) return;
      fade = screenFade.visible ? 0 : shown ? 1000 : fade; // under the screen's own fade the picture changes at once
      [old, shown] = [shown, next];
      timer = setTimeout(() => (old = null), fade); // FADE_ANIMATION_TIME
    };
    img.src = next;
    return () => {
      img.onload = null;
      clearTimeout(timer);
    };
  });

  // The Overview loads on first use (and is prefetched when the browser is idle after login).
  let OverviewView = $state.raw<Component<{ env: Env }> | null>(null);
  $effect(() => {
    if (overview.mode !== 'hidden' && !OverviewView) loadOverview().then((m) => (OverviewView = m.default)).catch(hideOverview);
  });
  // Until its code arrives, the keys still belong to the Overview: typing goes into the search, and Esc clears it,
  // then closes the Overview. Without this layer the keys are lost, and an embedded desktop takes Esc as "leave".
  $effect(() => {
    if (overview.mode === 'hidden' || OverviewView) return;
    const layer = openLayer();
    const onkey = (e: KeyboardEvent) => {
      if (!layer.top() || session.state !== 'session') return;
      if (e.key === 'Escape') {
        if (overview.query) overview.query = '';
        else hideOverview();
      } else if (e.key === 'Backspace') overview.query = overview.query.slice(0, -1);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) overview.query += e.key;
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onkey);
    return () => {
      removeEventListener('keydown', onkey);
      layer.close();
    };
  });
  // Quick Settings, the same way; locking the screen closes it, as GNOME closes every menu.
  let QuickSettingsView = $state.raw<Component | null>(null);
  $effect(() => {
    if (panel.open === 'quick-settings' && !QuickSettingsView) loadQuickSettings().then((m) => (QuickSettingsView = m.default)).catch(closePanel);
  });
  $effect(() => {
    if (!locked) return untrack(showNext);
    closePanel();
    endSwitch();
    notifications.banner = null;
  });
  let EndSessionView = $state.raw<Component | null>(null);
  $effect(() => {
    if (endSession.kind && !EndSessionView) loadEndSession().then((m) => (EndSessionView = m.default)).catch(cancelEndSession);
  });
  let PolkitView = $state.raw<Component | null>(null);
  $effect(() => {
    if (polkit.asking && !PolkitView) loadPolkit().then((m) => (PolkitView = m.default)).catch(() => answer(false));
  });
  let DateMenuView = $state.raw<Component | null>(null);
  $effect(() => {
    if (panel.open === 'date-menu' && !DateMenuView) loadDateMenu().then((m) => (DateMenuView = m.default)).catch(closePanel);
  });
  let BannerView = $state.raw<Component | null>(null);
  $effect(() => {
    if (notifications.banner && !BannerView) loadBanner().then((m) => (BannerView = m.default)).catch(resetNotifications);
  });
  let HotCorner = $state.raw<Component | null>(null);
  $effect(() => {
    if (prefs.hotCorner && !HotCorner) loadHotCorner().then((m) => (HotCorner = m.default)).catch(() => {});
  });
  let Switcher = $state.raw<typeof SwitcherView | null>(null);
  $effect(() => {
    if (switcher.visible && !Switcher) loadSwitcher().then((m) => (Switcher = m.default)).catch(endSwitch);
  });
  onMount(() => {
    prefetchSurfaces();
    loginNotices(safeStorage(), fsState.resetNotice);
    fsState.resetNotice = false;
    const tidy = () => prefs.emptyTrash && import('../apps/files/housekeeping').then((m) => m.tidyTrash());
    tidy();
    const hourly = setInterval(tidy, 3_600_000);
    for (const [key, on] of Object.entries(prefs.apps)) if (on && key.endsWith('/autostart')) launch(key.slice(0, -10) as AppId).catch(() => {});
    // Leaving the session (log out, restart, power off) quits every app; the next login starts clean.
    return () => {
      clearInterval(hourly);
      quitAll();
      answer(false);
      hideOverview();
      closePanel();
      endSwitch();
      resetNotifications();
      leaveFullscreen();
    };
  });
</script>

<div class="session" inert={locked}>
  <div class="wall" style:background-image={old ? `url(${old})` : placeholder}></div>
  {#key shown}
    <div class="wall real" class:show={shown} style:animation-duration={`${fade}ms`} style:background-image={shown && `url(${shown})`}></div>
  {/key}
  <TopBar mode="session" />
  {#if DesktopIcons}<DesktopIcons />{/if}
  <WindowLayer />
  {#if OverviewView && overview.mode !== 'hidden'}<OverviewView {env} />{/if}
  <Dock />
  {#if prefs.hotCorner && HotCorner}<HotCorner />{/if}
  {#if QuickSettingsView && panel.open === 'quick-settings'}<QuickSettingsView />{/if}
  {#if DateMenuView && panel.open === 'date-menu'}<DateMenuView />{/if}
  {#if BannerView && notifications.banner}{#key notifications.banner.id}<BannerView />{/key}{/if}
  {#if EndSessionView && endSession.kind}<EndSessionView />{/if}
  {#if PolkitView && polkit.asking}{#key polkit.asking}<PolkitView />{/key}{/if}
  <Keyboard />
  {#if Switcher}<Switcher />{/if}
</div>

<style>
  .session { position: fixed; inset: 0; animation: session-in var(--dur) var(--ease); }
  .wall { position: absolute; inset: 0; background: #2c001e center / cover no-repeat; } /* the wallpapers' primary-color */
  .wall.real { animation: wall-in var(--ease); }
  .wall.real:not(.show) { visibility: hidden; }
  @keyframes wall-in { from { opacity: 0; } }
  @keyframes session-in { from { opacity: 0; transform: scale(1.04); } }
</style>
