<script lang="ts">
  import logo from '../apps/settings/art/ubuntu-logo-text-dark.svg?url';
  import gear from '../apps/icons/emblem-system-symbolic.svg?url';
  import TopBar from '../shell/TopBar.svelte';
  import { dispatch } from '../system/session.svelte';
  import { EMBED, notifyParent } from '../embed';
  import { icon } from '../icons';
  import { panel, togglePanel } from '../shell/panel.svelte';
  import { layers } from '../system/layers.svelte';
  import { realName, userPicture } from '../system/account.svelte';
  import type AuthPromptView from './AuthPrompt.svelte';
  import type PopupMenuView from '../shell/PopupMenu.svelte';
  import { loadAuthPrompt, loadPopupMenu } from '../shell/surfaces';
  import { safeStorage } from '../system/settings';
  import { enterFullscreen, loadSession, saveSession, type SessionKind } from '../system/fullscreen';

  let step = $state<'users' | 'Username' | 'Password'>('users');
  let known = $state(true); // false after "Not listed?"
  let userButton = $state<HTMLButtonElement>();
  const store = safeStorage();
  let kind = $state<SessionKind>(loadSession(store));
  let choosing = $state(false);
  const SESSIONS: { id: SessionKind; label: string }[] = [
    { id: 'ubuntu', label: 'Ubuntu' },
    { id: 'fullscreen', label: 'Ubuntu (full screen)' },
  ];

  function logIn() {
    if (kind === 'fullscreen') void enterFullscreen(); // inside the key press or click: browsers allow it here
    dispatch('login');
  }
  function ask(listed: boolean) {
    known = listed;
    step = listed ? 'Password' : 'Username';
  }

  $effect(() => {
    if (step === 'users') userButton?.focus();
  });

  function onKey(e: KeyboardEvent) {
    if (layers.open) return; // a menu or a dialog has the keys
    if (e.key === 'Enter' && step === 'users' && !(e.target as Element).closest('button')) ask(true);
    else if (e.key === 'Enter' && step !== 'users' && !AuthPrompt) logIn(); // typed before the entry has loaded
    else if (e.key === 'Escape' && step !== 'users') {
      e.stopPropagation();
      step = 'users';
    } else if (e.key === 'Escape' && EMBED) return notifyParent('desktop:exit'); // "Press Esc to come back to the page"
    else return;
    e.preventDefault();
  }
  // Fetched while the user list shows.
  let AuthPrompt = $state.raw<typeof AuthPromptView | null>(null);
  const load = (failed: () => void) => loadAuthPrompt().then((m) => (AuthPrompt = m.default)).catch(failed);
  load(() => {});
  $effect(() => {
    if (step !== 'users' && !AuthPrompt) load(logIn);
  });
  let PopupMenu = $state.raw<typeof PopupMenuView | null>(null);
  $effect(() => {
    if (choosing && !PopupMenu) loadPopupMenu().then((m) => (PopupMenu = m.default)).catch(() => (choosing = false));
  });
</script>

<svelte:window onkeydown={onKey} />

<div class="gdm">
  <TopBar mode="login" />
  <!-- Choosing a user fades the list out. "Not listed?" and coming back change it at once. -->
  <div class="gdm-users" class:gone={step !== 'users'} class:fading={known} inert={step !== 'users'}>
    <button class="gdm-user" bind:this={userButton} onclick={() => ask(true)} onpointerenter={() => userButton!.focus()}>
      <img src={userPicture()} alt="" width="64" height="64" />
      <span>{realName()}</span>
    </button>
    <button class="gdm-notlisted" onclick={() => ask(false)}>Not listed?</button>
  </div>
  {#if step !== 'users' && AuthPrompt}
    <div class="gdm-prompt">
      {#key step}
        <AuthPrompt {known} question={step} onback={() => (step = 'users')} onanswer={() => (step === 'Username' ? (step = 'Password') : logIn())} />
      {/key}
    </div>
  {/if}
  <img class="gdm-logo" src={logo} alt="" width="187" height="72" />
  <div class="gdm-bottom" class:resting={choosing}>
    {#if step === 'Password'}
      <!-- Shell buttons take no key focus on a click: the password field keeps it, and gets it back when the menu closes. -->
      <button class="gdm-round" aria-label="Choose Session" onmousedown={(e) => e.preventDefault()} onclick={() => (choosing = true)}>
        <span class="sym" style:--icon={`url(${gear})`}></span>
      </button>
    {/if}
    <button
      class="gdm-round"
      class:on={panel.open === 'login-access'}
      aria-label="Accessibility"
      aria-expanded={panel.open === 'login-access'}
      data-panel-button="login-access"
      onmousedown={(e) => e.preventDefault()}
      onclick={() => togglePanel('login-access')}
    >
      <span class="sym" style:--icon={`url(${icon('org.gnome.Settings-accessibility-symbolic')})`}></span>
    </button>
  </div>
  {#if choosing && PopupMenu}
    <!-- Its arrow is at the menu's left end, so in this corner the screen's edge places it. -->
    <PopupMenu
      items={SESSIONS.map((s) => ({ kind: 'item' as const, id: s.id, label: s.label, ornament: s.id === kind ? ('dot' as const) : ('no-dot' as const) }))}
      anchor={new DOMRect(innerWidth, innerHeight - 80, 0, 48)}
      side="top"
      label="Choose Session"
      title="Session"
      onactivate={(id) => {
        kind = id as SessionKind;
        saveSession(store, kind);
      }}
      onclose={() => (choosing = false)}
    />
  {/if}
</div>

<style>
  .gdm { position: fixed; inset: 0; background: var(--sys-bg); color: var(--sys-fg); }
  .gdm-users { position: absolute; top: calc(50% - 91px); left: calc(50% - 176px); width: 351px; }
  .gone { opacity: 0; visibility: hidden; }
  .gone.fading { transition: opacity 250ms var(--ease), visibility 250ms; }
  .gdm-user { display: flex; align-items: center; gap: 18px; width: 100%; padding: 9px; border-radius: 16px; background: #3b3b3b; font-size: 1.364em; font-weight: 500; text-align: left; }
  .gdm-user:hover { background: #454545; }
  .gdm-user:focus { outline: none; background: #3c3837; box-shadow: inset 0 0 0 2px var(--focus-ring); }
  .gdm-user:focus:hover { background: #464240; }
  .gdm-user span { margin-bottom: 1px; }
  .gdm-user img { padding: 2px; border-radius: 50%; object-fit: cover; }
  .gdm-notlisted { height: 30px; margin: 6px -2px; padding: 0 12px; border-radius: 8px; font-weight: 500; }
  .gdm-notlisted:hover { background: #333; }
  .gdm-notlisted:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); }
  .gdm-prompt { position: absolute; inset: 0 1px 1px 0; display: grid; place-content: center; pointer-events: none; animation: gdm-in 250ms var(--ease); }
  @keyframes gdm-in { from { opacity: 0; } }
  /* In the middle, or left of the buttons on a phone. */
  .gdm-logo { position: absolute; left: min(50% - 94px, 100% - 355px); top: round(down, 96vh - 69.12px, 1px); } /* vertical-align .96 */
  .gdm-bottom { position: absolute; right: 32px; bottom: 32px; display: flex; gap: 16px; }
  .resting { pointer-events: none; } /* an open menu has the pointer */
  .gdm-round { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: #343434; }
  .gdm-round:hover { background: #3e3e3e; }
</style>
