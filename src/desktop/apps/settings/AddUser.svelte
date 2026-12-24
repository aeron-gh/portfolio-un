<svelte:options css="injected" />

<script lang="ts">
  // The Add User window: cc-add-user-dialog.blp and .c.
  import { onDestroy, tick } from 'svelte';
  import { authorize } from '../../system/polkit.svelte';
  import type { User } from '../../system/prefs';
  import Dialog from '../adw/Dialog.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import back from '../adw/assets/go-previous-symbolic.svg?url';
  import { isValidName, passwordStrength, usernameProblem } from './accounts';
  import Feedback from './Feedback.svelte';
  import InfoSwitchRow from './InfoSwitchRow.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import StrengthBar from './StrengthBar.svelte';
  import { ADMIN_TEXT } from './texts';

  let { taken, language, onadd, onclose }: { taken: string[]; language: string; onadd: (user: User) => void; onclose: () => void } = $props();
  let name = $state('');
  let username = $state('');
  let admin = $state(false);
  let now = $state(false);
  let second = $state(false);
  let password = $state('');
  let confirm = $state('');
  let timer = 0;
  onDestroy(() => clearTimeout(timer));

  const tip = $derived(usernameProblem(username, taken));

  // The bar and the lines keep the last answer while one types.
  let level = $state(0);
  let hint = $state('');
  let match = $state<boolean | null>(null);
  let barred = $state(false);
  let good = $state(false);
  let step = $state<HTMLElement>();
  let next = $state<HTMLElement>();

  /** 600 ms after the last key. */
  function typed() {
    good = false;
    clearTimeout(timer);
    timer = window.setTimeout(check, 600);
  }
  function check() {
    clearTimeout(timer);
    const found = password ? passwordStrength(password, { username }) : { level: 0, hint: '' };
    ({ level, hint } = found);
    if (password && !confirm) barred = level < 2;
    match = confirm ? password === confirm : null;
    good = level > 1 && password === confirm;
  }
  /** Esc too goes back one step at a time. */
  async function goBack() {
    second = false;
    await tick();
    next!.focus();
  }
  async function add() {
    if (!(await authorize('users'))) return;
    if (now && !second) {
      second = true;
      await tick();
      step!.querySelector('input')!.focus();
    } else {
      onadd({ name, username: username.toLowerCase(), admin, avatar: '', autoLogin: false, password: now, language });
      onclose();
    }
  }
</script>

{#snippet start()}
  {#if second}<button class="adw-button flat image" data-first aria-label="Back" title="Add User" onclick={goBack}><span class="sym" style:--icon={`url(${back})`}></span></button>
  {:else}<button class="adw-button text same" data-first onclick={onclose}>Cancel</button>{/if}
{/snippet}
{#snippet end()}
  {#if second}<button class="adw-button text suggested same" disabled={!good} onclick={add}>Add</button>
  {:else}<button bind:this={next} class="adw-button text suggested same" disabled={!username || !!tip || !isValidName(name)} onclick={add}>{now ? 'Next' : 'Add'}</button>{/if}
{/snippet}

<Dialog title={second ? 'Set Password' : 'Add User'} width={500} height={540} {start} {end} onclose={second ? goBack : onclose}>
  {#if second}
    <PreferencesPage>
      <div bind:this={step}>
        <div class="adw-boxed-list"><EntryRow joined password title="Password" bind:value={password} oninput={typed} onactivate={check} onleave={check} /></div>
        <StrengthBar {level} />
        {#if hint}<Feedback kind={level > 1 ? 'ok' : 'error'} text={hint} />
        {:else}<Feedback kind="info" text="For a good password, mix upper case, lower case, numbers and punctuation." />{/if}
      </div>
      <div>
        <div class="adw-boxed-list"><EntryRow joined password title="Confirm Password" bind:value={confirm} disabled={barred} oninput={typed} onactivate={check} onleave={check} /></div>
        {#if match !== null}<Feedback kind={match ? 'ok' : 'error'} text={match ? 'Passwords match' : 'Passwords do not match'} />{/if}
      </div>
    </PreferencesPage>
  {:else}
    <PreferencesPage>
      <div class="adw-group">
        <h2 class="heading">User Details</h2>
        <div>
          <div class="adw-boxed-list">
            <EntryRow joined title="Full Name" bind:value={name} />
            <EntryRow joined title="Username" bind:value={username} />
          </div>
          <Feedback kind={tip ? 'error' : 'info'} text={tip || 'Usernames can only include lower case letters, numbers, hyphens and underscores.'} />
        </div>
      </div>
      <div class="adw-boxed-list"><InfoSwitchRow title="Administrator" info={ADMIN_TEXT} checked={admin} onchange={(on) => (admin = on)} /></div>
      <div class="adw-group">
        <h2 class="heading">Password</h2>
        <div class="adw-boxed-list" role="radiogroup" aria-label="Password">
          <RadioRow title="User sets password on first login" checked={!now} onselect={() => (now = false)} />
          <RadioRow title="Set password now" checked={now} onselect={() => (now = true)} />
        </div>
      </div>
    </PreferencesPage>
  {/if}
</Dialog>

<style>
  .same { min-width: 80px; }
</style>
