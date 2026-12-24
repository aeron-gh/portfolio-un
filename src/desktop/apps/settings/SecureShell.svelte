<svelte:options css="injected" />

<script lang="ts">
  // The Secure Shell window: cc-secure-shell-page.blp and .c.
  import Dialog from '../adw/Dialog.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Toast from '../adw/Toast.svelte';
  import { hostName } from '../host';
  import { icon } from '../icons';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onclose }: { onclose: () => void } = $props();
  const command = `ssh ${hostName()}`;
  let copied = $state(0);
  function copy() {
    void navigator.clipboard?.writeText(command).catch(() => {});
    copied++;
  }
</script>

<Dialog title="Secure Shell" width={360} {onclose}>
  <PreferencesPage>
    <p>Access this device using Secure Shell (SSH)</p>
    <div class="adw-boxed-list">
      <!-- ponytail: stays off until the password window is built -->
      <SwitchRow title="Secure Shell" checked={false} onchange={() => {}} />
      <div class="adw-row property">
        <span class="titles"><span>SSH Login Command</span><span class="subtitle">{command}</span></span>
        <button class="adw-button flat image" aria-label="Copy" title="Copy" onclick={copy}><span class="sym" style:--icon={`url(${icon('edit-copy-symbolic')})`}></span></button>
      </div>
    </div>
  </PreferencesPage>
  {#key copied}{#if copied}<Toast title="Command copied to clipboard" ondismiss={() => (copied = 0)} />{/if}{/key}
</Dialog>

<style>
  p { margin: 0; text-align: center; opacity: .55; }
</style>
