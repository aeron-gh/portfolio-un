<!-- authPrompt.js: the picture, the name and the password entry of the login and the lock screen. Any answer is right. -->
<svelte:options css="injected" />

<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import back from '../apps/adw/assets/go-previous-symbolic.svg?url';
  import PasswordEntry from '../shell/PasswordEntry.svelte';
  import { realName, userPicture } from '../system/account.svelte';
  import nobody from './icons/avatar-default-symbolic.svg?url';

  let { known = true, question = 'Password', typed = '', onback, onanswer }: {
    /** false: a name typed by hand, so there is no picture. */
    known?: boolean;
    question?: 'Username' | 'Password';
    /** The key that opened it. */
    typed?: string;
    onback?: () => void;
    onanswer: () => void;
  } = $props();
  let form = $state<HTMLFormElement>();
  let value = $state(untrack(() => typed));

  onMount(() => form!.querySelector('input')!.focus());
</script>

<form bind:this={form} class="auth-prompt" class:greeter={onback} class:asking={question === 'Username'} onsubmit={(e) => (e.preventDefault(), onanswer())}>
  {#if known}
    <img class="avatar" src={userPicture()} alt="" width="160" height="160" />
  {:else}
    <span class="avatar nobody"><span class="sym" style:--icon={`url(${nobody})`}></span></span>
  {/if}
  <p class="name">{known ? realName() : ''}</p>
  <div class="answer">
    {#if onback}
      <button type="button" class="back" aria-label="Back" onmousedown={(e) => e.preventDefault()} onclick={onback}><span class="sym" style:--icon={`url(${back})`}></span></button>
    {/if}
    <PasswordEntry bind:value label={question} secret={question === 'Password'} />
  </div>
</form>

<style>
  /* Pixels as Clutter gives them: it cuts half pixels off, a browser rounds them up. */
  .auth-prompt { width: 367px; padding-bottom: 49px; pointer-events: auto; }
  .asking { padding-bottom: 67px; } /* the line for a hint about names */
  .avatar { display: block; width: 160px; height: 160px; margin-left: 103px; border-radius: 50%; object-fit: cover; }
  .nobody { display: grid; place-items: center; background: rgb(242 242 242 / .13); }
  .nobody .sym { width: 100px; height: 100px; }
  .name { height: 33px; margin: 24px 0 29px; padding: 1px 1px 0 0; overflow: hidden; text-align: center; text-overflow: ellipsis; white-space: nowrap; font-size: 1.818em; }
  .answer { --entry-width: 275px; --entry-pad: 9px; --entry-gap: 18px; --entry-fg: #f2f2f2; --caps: #f2f2f2; --entry: rgb(242 242 242 / .1); --entry-hover: var(--entry); --entry-focus: var(--entry); position: relative; display: grid; justify-items: center; }
  .greeter .answer { --entry: #3b3b3b; --entry-hover: #454545; --entry-focus: #3d3938; --entry-ring: inset 0 0 0 2px var(--focus-ring); }
  .back { position: absolute; left: 0; top: 1px; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #343434; }
  .back:hover { background: #3e3e3e; }
  .back:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); }
</style>
