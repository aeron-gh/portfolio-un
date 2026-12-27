<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import Login from './boot/Login.svelte';
  import type LockView from './boot/Lock.svelte';
  import type PowerOffView from './boot/PowerOff.svelte';
  import { loadEndSession, loadLock, loadPowerOff } from './shell/surfaces';
  import Session from './shell/Session.svelte';
  import ScreenFilters from './shell/ScreenFilters.svelte';
  import SuspendScreen from './shell/SuspendScreen.svelte';
  import { cancelEndSession, endSession } from './system/end-session.svelte';
  import { fs, initFs } from './fs/fs.svelte';
  import { ACCENTS } from './system/settings';
  import { currentStyle, settings } from './system/settings.svelte';
  import { dispatch, session } from './system/session.svelte';
  import { layers } from './system/layers.svelte';
  import { EMBED, isTyping, notifyParent } from './embed';
  import { setAccount } from './system/account.svelte';
  import type { Env } from './env';
  import type { FsNode } from './fs/vfs';
  import { close, launch, wm } from './wm/wm.svelte';
  import type { AppId } from './apps/registry';
  import { overview } from './shell/overview.svelte';
  import type { ChooserRequest } from './shell/file-chooser';
  import { panel } from './shell/panel.svelte';
  import { notifications, notify } from './system/notifications.svelte';

  let { seed, env }: { seed: FsNode; env: Env } = $props();
  initFs(seed);
  setAccount(env);

  const BOOT_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200;

  onMount(() => {
    document.documentElement.dataset.desktop = 'mounted';
    (window as unknown as { ubuntu: Record<string, unknown> }).ubuntu = {
      lock: () => dispatch('lock'),
      logout: () => dispatch('logout'),
      powerOff: () => dispatch('powerOff'),
      restart: () => dispatch('restart'),
      launch: (app: AppId, args?: unknown) => launch(app, args),
      close: (id: string) => close(id),
      windows: () => $state.snapshot(wm.wins),
      overview: () => $state.snapshot(overview),
      panel: () => $state.snapshot(panel),
      notify: (n: Parameters<typeof notify>[0]) => notify(n),
      notifications: () => $state.snapshot(notifications),
      read: (path: string) => fs().read(path),
      choose: (parent: string, request: ChooserRequest) => import('./shell/file-chooser').then((m) => m.choose(parent, request)),
    };
    notifyParent('desktop:ready');
  });

  // Plymouth: shown while booting, then hands over to the login screen.
  $effect(() => {
    const booting = session.state === 'boot';
    const plymouth = document.getElementById('plymouth');
    plymouth?.classList.toggle('done', !booting);
    plymouth?.setAttribute('aria-hidden', String(!booting)); // faded out: no longer read as "Starting Ubuntu"
    if (!booting) return;
    const t = setTimeout(() => (dispatch('booted'), settings.autoLogin && dispatch('login')), BOOT_MS);
    return () => clearTimeout(t);
  });

  $effect(() => {
    const root = document.documentElement;
    const greeter = session.state === 'boot' || session.state === 'login'; // a user of its own: always dark and orange
    const style = greeter ? 'dark' : currentStyle();
    root.dataset.style = style;
    root.style.setProperty('--accent', ACCENTS[greeter ? 'orange' : settings.accent][style]);
    root.dataset.accent = settings.accent;
    if (settings.accent !== 'orange') import('./system/accent-icons').catch(() => {});
  });

  $effect(() => {
    if (session.state === 'off') notifyParent('desktop:exit');
  });

  // GNOME's default: the screen blanks and locks after 5 minutes without input.
  const IDLE_MS = 5 * 60_000;
  let idle = $state(false);
  $effect(() => {
    if (session.state !== 'session') return;
    idle = false;
    const lock = () => ((idle = true), dispatch('lock'));
    let timer = setTimeout(lock, IDLE_MS);
    const poke = () => {
      clearTimeout(timer);
      timer = setTimeout(lock, IDLE_MS);
    };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
    for (const e of events) addEventListener(e, poke, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const e of events) removeEventListener(e, poke);
    };
  });

  // Embedded: Esc on a quiet session hands control back to the homepage.
  let quiet = false;
  /** Asked before anything gets the key: closing a menu with it would look quiet afterwards. */
  function onkeydowncapture(e: KeyboardEvent) {
    quiet = EMBED && e.key === 'Escape' && session.state === 'session' && !layers.open && !isTyping(e.target);
  }
  /** Told after everything had the key: an inner page goes back with it, an attached window closes. */
  function onkeydown(e: KeyboardEvent) {
    if (quiet && !e.defaultPrevented) notifyParent('desktop:exit');
  }
  let PowerOff = $state.raw<typeof PowerOffView | null>(null);
  $effect(() => {
    if (session.state === 'off' && !EMBED && !PowerOff) loadPowerOff().then((m) => (PowerOff = m.default)).catch(() => {});
  });
  // Fetched while the login screen shows: a key pressed right after locking is for the password.
  let Lock = $state.raw<typeof LockView | null>(null);
  const fetchLock = (failed: () => void) => loadLock().then((m) => (Lock = m.default)).catch(failed);
  fetchLock(() => {});
  $effect(() => {
    if (session.state === 'lock' && !Lock) fetchLock(() => dispatch('unlock'));
  });
  let EndSession = $state.raw<Component | null>(null);
  $effect(() => {
    if (endSession.kind && !EndSession) loadEndSession().then((m) => (EndSession = m.default)).catch(cancelEndSession);
  });
  // Chromium on Linux pastes on any middle click. Ubuntu pastes only into the field clicked.
  function onmouseup(e: MouseEvent): void {
    if (e.button === 1 && !(e.target as Element).closest('input, textarea')) e.preventDefault();
  }
</script>

<svelte:window {onkeydowncapture} {onkeydown} {onmouseup} />

{#if session.state === 'login'}
  <Login />
  <ScreenFilters />
{:else if session.state === 'session' || session.state === 'lock'}
  <Session {env} locked={session.state === 'lock'} />
  {#if session.state === 'lock' && Lock}<Lock {env} byHand={!idle} />{/if}
  <ScreenFilters />
{:else if session.state === 'off' && !EMBED}
  {#if PowerOff}<PowerOff />{/if}
{/if}
{#if endSession.suspended}<SuspendScreen />{/if}
{#if EndSession && endSession.kind && session.state !== 'lock'}<EndSession />{/if}
