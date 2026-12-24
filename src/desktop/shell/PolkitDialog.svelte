<script lang="ts">
  // The password window: polkitAgent.js. Like the login screen, it takes any password.
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import reveal from '../apps/icons/view-reveal-symbolic.svg?url';
  import conceal from '../apps/icons/view-conceal-symbolic.svg?url';
  import { realName, userPicture } from '../system/account.svelte';
  import { ACTIONS, answer, polkit } from '../system/polkit.svelte';
  import ModalDialog from './ModalDialog.svelte';

  const text = ACTIONS[polkit.asking!];
  let password = $state('');
  let shown = $state(false);
  let caps = $state(false);
  const authenticate = () => password && answer(true);
</script>

<svelte:window onkeydown={(e) => (caps = e.getModifierState('CapsLock'))} onkeyup={(e) => (caps = e.getModifierState('CapsLock'))} />

<ModalDialog
  title="Authentication Required"
  description={text}
  width={28}
  buttons={[{ label: 'Cancel', action: () => answer(false) }, { label: 'Authenticate', disabled: !password, action: authenticate }]}
  oncancel={() => answer(false)}
>
  <div class="user">
    <img src={userPicture()} alt="" width="64" height="64" />
    <span>{realName()}</span>
  </div>
  <form onsubmit={(e) => (e.preventDefault(), authenticate())}>
    <div class="entry">
      <!-- dots by style: a password field would have the browser offer to save it -->
      <input class:dots={password && !shown} bind:value={password} placeholder="Password" aria-label="Password" autocomplete="off" spellcheck="false" />
      <button type="button" tabindex="-1" aria-label={shown ? 'Hide Password' : 'Show Password'} onmousedown={(e) => e.preventDefault()} onclick={() => (shown = !shown)}>
        <span class="sym" style:--icon={`url(${shown ? conceal : reveal})`}></span>
      </button>
    </div>
    {#if caps}<p transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}>Caps lock is on</p>{/if}
  </form>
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
  input { flex: 1; min-width: 0; height: 18px; padding: 0; border: 0; background: none; color: inherit; font: inherit; outline: none; }
  input::placeholder { color: color-mix(in srgb, var(--pop-fg) 70%, transparent); opacity: 1; padding-left: 2px; }
  .dots { -webkit-text-security: disc; }
  .entry button { display: grid; padding: 0 4px; margin: -1px 0; }
  p { margin: 0; font-size: .818em; line-height: 16px; padding-bottom: 8px; color: var(--caps); } /* .caps-lock-warning-label */
</style>
