<svelte:options css="injected" />

<script lang="ts" module>
  import balls from './fonts/password-balls.woff?url';

  // The Shell's password dots are larger than a browser's. This font has only them.
  const face = new FontFace('Password Balls', `url(${balls})`, { unicodeRange: 'U+2022, U+25CF' });
  document.fonts.add(face);
  void face.load().catch(() => {});
</script>

<script lang="ts">
  // The Shell's password windows: polkitAgent.js, and keyring.js for a realm. Any password is right.
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import reveal from '../apps/icons/view-reveal-symbolic.svg?url';
  import conceal from '../apps/icons/view-conceal-symbolic.svg?url';
  import { realName, userPicture } from '../system/account.svelte';
  import { answer, polkit, type Action } from '../system/polkit.svelte';
  import check from './icons/check-symbolic.svg?url';
  import ModalDialog from './ModalDialog.svelte';

  const TEXTS: Record<Action, string> = {
    users: 'Authentication is required to change user data',
    'remote-login': 'Authentication is required to enable or disable remote sessions',
    ssh: 'Authentication is required to enable or disable remote login',
    interfaces: 'Authentication is required to connect or disconnect interfaces', // snapd's own
    color: 'Authentication is required to install the color profile for all users',
    realm: 'Please enter your password below.', // goakerberosprovider.c
  };
  const realm = polkit.asking === 'realm';
  let password = $state('');
  let shown = $state(false);
  let caps = $state(false);
  let remember = $state(false); // nothing is remembered: the password is gone with the window
  const authenticate = () => (password || realm) && answer(true);
</script>

<svelte:window onkeydown={(e) => (caps = e.getModifierState('CapsLock'))} onkeyup={(e) => (caps = e.getModifierState('CapsLock'))} />

<ModalDialog
  title={realm ? undefined : 'Authentication Required'}
  description={TEXTS[polkit.asking!]}
  width={28}
  buttons={[{ label: 'Cancel', action: () => answer(false) }, realm ? { label: 'Continue', action: authenticate } : { label: 'Authenticate', disabled: !password, action: authenticate }]}
  oncancel={() => answer(false)}
>
  {#if !realm}
    <div class="user">
      <img src={userPicture()} alt="" width="64" height="64" />
      <span>{realName()}</span>
    </div>
  {/if}
  <form onsubmit={(e) => (e.preventDefault(), authenticate())}>
    <div class="entry">
      <!-- dots by style: a password field would have the browser offer to save it -->
      <input class:dots={password && !shown} bind:value={password} placeholder={realm ? undefined : 'Password'} aria-label="Password" autocomplete="off" spellcheck="false" />
      <button type="button" tabindex="-1" aria-label={shown ? 'Hide Password' : 'Show Password'} onmousedown={(e) => e.preventDefault()} onclick={() => (shown = !shown)}>
        <span class="sym" style:--icon={`url(${shown ? conceal : reveal})`}></span>
      </button>
    </div>
    {#if caps}<p transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}>Caps lock is on</p>{/if}
  </form>
  {#if realm}
    <button class="check" role="checkbox" aria-checked={remember} onclick={() => (remember = !remember)}>
      <span class="box"><span class="frame"><span class="sym" style:--icon={`url(${check})`}></span></span></span>Remember this password
    </button>
  {/if}
</ModalDialog>

<style>
  .user { display: grid; justify-items: center; gap: 8px; margin-bottom: 6px; }
  .user img { border-radius: 50%; object-fit: cover; }
  .user span { font-size: 1.182em; font-weight: 500; line-height: 22px; }
  /* Room for the message after a wrong password (.prompt-dialog-null-label): any password is right here. */
  form { padding-bottom: 42px; --entry: #e5e5e5; --entry-hover: #dbdbdb; --caps: #a14a0b; display: grid; justify-items: center; }
  .entry { position: relative; display: flex; align-items: center; gap: 6px; box-sizing: content-box; width: 20em; margin-bottom: 8px; padding: 12px 9px; border-radius: 8px; background: var(--entry); color: color-mix(in srgb, var(--pop-fg) 70%, transparent); }
  :global(:root[data-style='dark']) form { --entry: #48484c; --entry-hover: #525256; --caps: #fea320; }
  .entry:hover { background: var(--entry-hover); color: var(--pop-fg); }
  .entry:focus-within { background: color-mix(in srgb, var(--focus-base) 5%, var(--entry)); color: var(--pop-fg); box-shadow: inset 0 0 0 2px var(--focus-ring); }
  input { flex: 1; min-width: 0; height: 18px; padding: 0 0 0 2px; /* clutter-text.c, TEXT_PADDING */ border: 0; background: none; color: inherit; font: inherit; outline: none; }
  input::placeholder { color: color-mix(in srgb, var(--pop-fg) 70%, transparent); opacity: 1; }
  .dots { -webkit-text-security: disc; font-family: 'Password Balls', var(--font-ubuntu); }
  .entry button { display: grid; padding: 0 4px; margin: -1px 0; }
  /* .check-box in the compiled Yaru shell CSS. */
  .check { --line: rgb(0 0 0 / .15); display: flex; align-items: center; gap: .8em; padding: 0; }
  :global(:root[data-style='dark']) .check { --line: rgb(255 255 255 / .15); }
  .check:hover { --line: rgb(0 0 0 / .2); }
  :global(:root[data-style='dark']) .check:hover { --line: rgb(255 255 255 / .2); }
  .check:focus { outline: none; }
  .box { padding: 2px; border-radius: 7px; }
  .check:focus .box { background: rgb(0 0 0 / .01); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 35%, transparent); }
  .frame { display: block; padding: 1px; border: 2px solid var(--line); border-radius: 6px; color: transparent; }
  .frame .sym { display: block; width: 14px; height: 14px; }
  .check[aria-checked='true'] .frame { border-color: transparent; background: var(--accent) border-box; color: #fff; }
  p { margin: 0; font-size: .818em; line-height: 16px; padding-bottom: 8px; color: var(--caps); } /* .caps-lock-warning-label */
</style>
