<svelte:options css="injected" />

<script lang="ts">
  // The Shell's password windows: polkitAgent.js, and keyring.js for a realm. Any password is right.
  import { realName, userPicture } from '../system/account.svelte';
  import { answer, polkit, type Action } from '../system/polkit.svelte';
  import check from './icons/check-symbolic.svg?url';
  import ModalDialog from './ModalDialog.svelte';
  import PasswordEntry from './PasswordEntry.svelte';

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
  let remember = $state(false); // nothing is remembered: the password is gone with the window
  const authenticate = () => (password || realm) && answer(true);
</script>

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
    <PasswordEntry bind:value={password} placeholder={realm ? '' : undefined} />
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
  form {
    --entry: #e5e5e5; --entry-hover: #dbdbdb; --caps: #a14a0b; --entry-fg: var(--pop-fg);
    --entry-focus: color-mix(in srgb, var(--focus-base) 5%, var(--entry)); --entry-ring: inset 0 0 0 2px var(--focus-ring);
    --entry-width: calc(20em + 18px); --entry-pad: 12px; --entry-gap: 8px;
    display: grid; justify-items: center; padding-bottom: 42px;
  }
  :global(:root[data-style='dark']) form { --entry: #48484c; --entry-hover: #525256; --caps: #fea320; }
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
</style>
