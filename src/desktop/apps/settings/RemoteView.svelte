<svelte:options css="injected" />

<script lang="ts">
  // Both pages of Remote Desktop: cc-desktop-sharing-page and cc-remote-login-page (.blp and .c).
  import { authorize, polkit } from '../../system/polkit.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import Banner from '../adw/Banner.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import { hostName } from '../host';
  import { icon } from '../icons';
  import PreferencesPage from './PreferencesPage.svelte';
  import { certificate, generate, isOn, remote, turn, type Kind } from './remote.svelte';

  let { kind, oncopy, onverify }: { kind: Kind; /** A toast says so. */ oncopy: (text: string, toast: string) => void; onverify: () => void } = $props();
  const login = $derived(kind === 'login');
  const locked = $derived(login && !polkit.allowed['remote-login']);
  const server = $derived(remote[kind]);
  const port = $derived(server.port ? String(server.port) : '—');
</script>

{#snippet copy(text: string, toast: string, disabled = false)}
  <button class="adw-button flat image" aria-label="Copy" title="Copy" {disabled} onclick={() => oncopy(text, toast)}><span class="sym" style:--icon={`url(${icon('edit-copy-symbolic')})`}></span></button>
{/snippet}
{#snippet copyName()}{@render copy(server.username, 'Username copied to clipboard', locked)}{/snippet}
{#snippet copyPassword()}{@render copy(server.password, 'Password copied to clipboard', locked)}{/snippet}

{#if login}<Banner title="Some settings are locked" button="Unlock…" shown={locked} onbutton={() => void authorize('remote-login')} />{/if}
<PreferencesPage>
  <p>
    {login
      ? 'Remotely connect to your user account when it isn’t being used. The display resolution can be set from the remote.'
      : 'Share your existing desktop with other devices. The remote connection uses the existing screen resolution.'}
  </p>
  <div class="adw-boxed-list">
    <SwitchRow title={login ? 'Remote Login' : 'Desktop Sharing'} checked={isOn(kind)} disabled={locked || (login && server.busy)} onchange={(on) => void turn(kind, on)} />
    {#if !login}
      <SwitchRow title="Remote Control" subtitle="Allows desktop shares to control the screen" checked={prefs.remoteControl} disabled={!isOn(kind)} onchange={(remoteControl) => updatePrefs({ remoteControl })} />
    {/if}
  </div>
  <div class="adw-group">
    <div class="labels">
      <h2>How to Connect</h2>
      <p>Use a remote desktop app to connect using the RDP protocol. Additional information about the device’s network location may also be required.</p>
    </div>
    <div class="adw-boxed-list">
      <div class="adw-row property">
        <span class="titles"><span>Hostname</span><span class="subtitle">{hostName()}</span></span>
        {@render copy(hostName(), 'Device address copied to clipboard')}
      </div>
      <div class="adw-row property" aria-disabled={!server.port || undefined}>
        <span class="titles"><span>Port</span><span class="subtitle">{port}</span></span>
        {@render copy(port, 'Port number copied to clipboard', !server.port)}
      </div>
    </div>
  </div>
  <div class="adw-group">
    <h2 class="heading" class:off={locked}>Login Details</h2>
    <div class="adw-boxed-list">
      <EntryRow joined title="Username" bind:value={server.username} disabled={locked} end={copyName} />
      {#key locked}<EntryRow joined password title="Password" bind:value={server.password} disabled={locked} end={copyPassword} />{/key}
    </div>
  </div>
  <div class="buttons">
    <ButtonRow title="Generate New Password" disabled={locked} onactivate={() => generate(kind)} />
    <ButtonRow title="Verify Fingerprint" disabled={locked || !certificate(kind)} onactivate={onverify} />
  </div>
</PreferencesPage>

<style>
  p { margin: 0; padding-bottom: .8px; line-height: 17.6px; text-align: center; opacity: .55; }
  .labels { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }
  .labels h2 { margin: 0; font-size: 1em; line-height: 18px; font-weight: bold; }
  .labels p { margin-right: -8px; padding: 0; text-align: left; line-height: round(up, 140%, 1px); } /* Pango fits a word more on a line */
  .off { filter: opacity(50%); }
  .buttons { display: grid; gap: 12px; }
</style>
