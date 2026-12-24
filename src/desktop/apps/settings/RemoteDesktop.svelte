<svelte:options css="injected" />

<script lang="ts">
  // cc-remote-desktop-page and cc-encryption-fingerprint-dialog (.blp and .c).
  import Dialog from '../adw/Dialog.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import Toast from '../adw/Toast.svelte';
  import ViewSwitcher, { type View } from '../adw/ViewSwitcher.svelte';
  import sharingIcon from './icons/org.gnome.Settings-desktop-sharing-symbolic.svg?url';
  import loginIcon from './icons/org.gnome.Settings-remote-desktop-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import { columns } from './remote';
  import { certificate, load, type Kind } from './remote.svelte';
  import RemoteView from './RemoteView.svelte';

  let { onback }: { onback: () => void } = $props();
  const VIEWS: View[] = [{ id: 'sharing', title: 'Desktop Sharing', icon: sharingIcon }, { id: 'login', title: 'Remote Login', icon: loginIcon }];
  let view = $state('sharing');
  let width = $state(1000);
  let verifying = $state(false);
  let toast = $state({ text: '', count: 0 });
  const narrow = $derived(width <= 450); // Adw.Breakpoint
  load();

  function copy(text: string, said: string) {
    void navigator.clipboard?.writeText(text).catch(() => {});
    toast = { text: said, count: toast.count + 1 };
  }
</script>

{#snippet switcher()}<ViewSwitcher views={VIEWS} bind:selected={view} />{/snippet}
{#snippet untitled()}{/snippet}
{#snippet dialogs()}
  {#if verifying}
    <Dialog title="Encryption Fingerprint" header={untitled} width={360} onclose={() => (verifying = false)}>
      <StatusPage compact title="Encryption Fingerprint" description="The encryption fingerprint can be seen in connecting clients and should be identical">
        <div class="fingerprint">{#each columns(certificate(view as Kind)) as half, i (i)}<pre>{half}{'\n\n'}</pre>{/each}</div>
      </StatusPage>
    </Dialog>
  {/if}
{/snippet}

<Panel title="Remote Desktop" from="System" header={narrow ? undefined : switcher} bind:width {onback} {dialogs}>
  {#each VIEWS as v (v.id)}
    <div class="view" hidden={view !== v.id}><RemoteView kind={v.id as Kind} oncopy={copy} onverify={() => (verifying = true)} /></div>
  {/each}
  {#if narrow}<div class="bar"><ViewSwitcher views={VIEWS} bind:selected={view} narrow /></div>{/if}
  {#key toast.count}{#if toast.text}<Toast title={toast.text} ondismiss={() => (toast.text = '')} />{/if}{/key}
</Panel>

<style>
  .view { display: flex; flex: 1; flex-direction: column; min-height: 0; }
  .view[hidden] { display: none; }
  .bar { flex: none; display: grid; justify-content: center; padding: 6px 10px; }
  .fingerprint { display: flex; }
  pre { margin: 0 25px; font: 14.67px/17px 'DejaVu Sans Mono', var(--font-ubuntu-mono), monospace; text-align: left; }
</style>
