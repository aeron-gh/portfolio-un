<svelte:options css="injected" />

<script lang="ts">
  // The Add Enterprise Login window: cc-enterprise-login-dialog.blp and .c.
  import { onDestroy } from 'svelte';
  import Dialog from '../adw/Dialog.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import Feedback from './Feedback.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let domain = $state('');
  let username = $state('');
  let password = $state('');
  let found = $state<'busy' | 'error' | null>(null);
  let timer = 0;
  onDestroy(() => clearTimeout(timer));

  /** It waits 600 ms, then asks the network. No domain is ever there, so Add stays off. */
  function typed() {
    clearTimeout(timer);
    if (domain) timer = window.setTimeout(() => (found = 'error'), 600 + 400);
    found = domain ? 'busy' : null;
  }
</script>

{#snippet start()}<button class="adw-button text same" data-first onclick={onclose}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested same" disabled>Add</button>{/snippet}

<Dialog title="Add Enterprise Login" width={600} height={540} {start} {end} {onclose}>
  <PreferencesPage description="Enterprise login allows an existing centrally managed account to be used on this device.">
    <div>
      <div class="adw-boxed-list"><EntryRow joined title="Domain" bind:value={domain} look={found === 'error' ? 'error' : undefined} oninput={typed} /></div>
      <Feedback kind={found ?? 'info'} text={found === 'busy' ? 'Checking domain…' : found ? 'Domain not found' : 'Should match the web domain of the account provider'} />
    </div>
    <div class="adw-boxed-list">
      <EntryRow joined title="Username" bind:value={username} />
      <EntryRow joined password title="Password" bind:value={password} />
    </div>
  </PreferencesPage>
</Dialog>

<style>
  .same { min-width: 80px; }
</style>
