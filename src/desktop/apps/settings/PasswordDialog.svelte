<svelte:options css="injected" />

<script lang="ts">
  // cc-password-dialog.blp and .c. Nothing typed here is kept, as every password works.
  import { onDestroy } from 'svelte';
  import Dialog from '../adw/Dialog.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import { passwordStrength } from './accounts';
  import Feedback from './Feedback.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import StrengthBar from './StrengthBar.svelte';

  let { username, own, ondone, onclose }: { username: string; own: boolean; ondone: (set: boolean) => void; onclose: () => void } = $props();
  let old = $state('');
  let password = $state('');
  let confirm = $state('');
  let oldOk = $state(!own);
  let now = $state(own); // else at the next login
  let timer = 0;
  onDestroy(() => clearTimeout(timer));

  // While one types, the bar and its line keep the last answer. A key only turns the rows red and Change off.
  let level = $state(0);
  let said = $state<{ kind: 'ok' | 'error'; text: string } | null>(null);
  let hint = '';
  let red = $state({ password: false, confirm: false });
  let good = $state(false);
  const ready = $derived(!now || (oldOk && good));

  /** 600 ms after the last key. */
  function later(check: () => void) {
    clearTimeout(timer);
    timer = window.setTimeout(check, 600);
  }
  function at(check: () => void) {
    clearTimeout(timer);
    check();
  }
  const checkOld = () => (oldOk = old !== '');
  function check() {
    const found = passwordStrength(password, { old, username });
    level = found.level;
    if (found.hint !== hint) said = { kind: level > 1 ? 'ok' : 'error', text: (hint = found.hint) };
    if (level > 1 || password) red.password = level < 2;
    const same = password === confirm;
    if (confirm) {
      red.confirm = !same;
      said = { kind: same ? 'ok' : 'error', text: same ? 'Passwords match' : 'Passwords do not match' };
    }
    good = level > 1 && same;
  }
  let touched = $state(false);
  function typed() {
    red = { password: true, confirm: true };
    touched = true;
    typedAgain();
  }
  function typedAgain() {
    red.confirm = true;
    good = false;
    later(check);
  }
</script>

<Dialog title="Change Password" width={640} height={420} {onclose}>
  {#snippet start()}<button class="adw-button text" data-first onclick={onclose}>Cancel</button>{/snippet}
  {#snippet end()}<button class="adw-button text suggested" disabled={!ready} onclick={() => (ondone(now), onclose())}>Change</button>{/snippet}
  <PreferencesPage>
    {#if own}
      <div>
        <div class="adw-boxed-list">
          <EntryRow joined password title="Current Password" bind:value={old} look={old && !oldOk ? 'error' : undefined} oninput={() => ((oldOk = false), later(checkOld))} onactivate={() => at(checkOld)} onleave={() => at(checkOld)} />
        </div>
        <Feedback kind={old ? (oldOk ? 'ok' : 'error') : undefined} text={old ? (oldOk ? 'Passwords match' : 'Passwords do not match') : ''} />
      </div>
    {/if}
    <div>
      <div class="adw-boxed-list">
        <EntryRow joined password title="New Password" bind:value={password} disabled={!oldOk} look={red.password ? 'error' : undefined} oninput={typed} onactivate={() => at(check)} onleave={() => at(check)} />
        <EntryRow joined password title="Confirm Password" bind:value={confirm} disabled={!oldOk} look={red.confirm ? 'error' : undefined} oninput={typedAgain} onactivate={() => at(check)} onleave={() => at(check)} />
      </div>
      <StrengthBar {level} />
      {#if touched && said}<Feedback {...said} />{/if}
    </div>
    {#if !own}
      <div class="adw-boxed-list" role="radiogroup">
        <RadioRow title="Allow user to change their password on next login" checked={!now} onselect={() => (now = false)} />
        <RadioRow title="Set a password now" checked={now} onselect={() => (now = true)} />
      </div>
    {/if}
  </PreferencesPage>
</Dialog>
