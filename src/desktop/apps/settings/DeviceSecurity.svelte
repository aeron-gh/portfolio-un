<svelte:options css="injected" />

<script lang="ts">
  // The Device Security page: cc-firmware-security-page.blp and .c, and its three windows.
  import { onDestroy } from 'svelte';
  import recent from '../icons/document-open-recent-symbolic.svg?url';
  import Dialog from '../adw/Dialog.svelte';
  import Spinner from '../adw/Spinner.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import Toast from '../adw/Toast.svelte';
  import Group from './Group.svelte';
  import { sym } from './page-icon';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { securityReport } from './reports';

  let { onback, opened = 0 }: {
    onback: () => void;
    /** When Privacy & Security was opened: the checks start then, and take 1.5 seconds. */
    opened?: number;
  } = $props();
  const left = opened + 1500 - Date.now();
  let ready = $state(left <= 0);
  const timer = setTimeout(() => (ready = true), Math.max(0, left));
  onDestroy(() => clearTimeout(timer));

  const CARDS = [
    {
      icon: 'security-high-symbolic', title: 'Protected', text: 'Hardware has a strong level of protection.', report: true,
      more: 'This device passes current security tests. It is protected against the majority of hardware security threats.',
    },
    {
      icon: 'channel-secure-symbolic', title: 'Secure Boot is Active', text: 'Protected against malicious software when the device starts.', report: false,
      more: 'Secure boot prevents malicious software from being loaded when the device starts. It is currently turned on and is functioning correctly.',
    },
  ];
  const ABOUT = `Device security provides information about how protected your device is against security issues which target the hardware itself.

Aspects of hardware that affect security include:

• security features that are built into a hardware itself;
• how the hardware is configured to protect against security issues;
• the security of the software runs directly on the hardware.

Security threats which affect hardware include malware and viruses that target the software that runs directly on the hardware. It also includes physical tampering, such as physical connection to the hardware to read data and implant malware.

Device security is just one aspect of security, and does not reflect the overall security status of the system and applications.`;

  let card = $state.raw<(typeof CARDS)[number] | null>(null);
  let about = $state(false);
  let copied = $state(0);
  function copy() {
    void navigator.clipboard?.writeText(securityReport('Ubuntu 26.04.1 LTS', new Date())).catch(() => {});
    copied++;
  }
  function close() {
    [card, about, copied] = [null, false, 0];
  }
</script>

{#snippet shield(name: string)}<span class="round"><span class="sym" style:--icon={`url(${sym(name)})`}></span></span>{/snippet}
{#snippet untitled()}{/snippet}
{#snippet help()}
  <button class="adw-button flat image" aria-label="About Device Security" title="About Device Security" onclick={() => (about = true)}><span class="sym" style:--icon={`url(${sym('help-about-symbolic')})`}></span></button>
{/snippet}
{#snippet dialogs()}
  {#if about}
    <Dialog title="About Device Security" width={420} onclose={close}><p class="about" tabindex="-1" data-first>{ABOUT}</p></Dialog>
  {:else if card}
    <Dialog title={card.title} header={untitled} width={420} onclose={close}>
      <div class="more">
        {@render shield(card.icon)}
        <h2>{card.title}</h2>
        <p>{card.more}</p>
        {#if card.report}<button class="adw-button pill" onclick={copy}>Copy Technical Report</button>{/if}
      </div>
      {#key copied}{#if copied}<Toast title="Report copied to clipboard" ondismiss={() => (copied = 0)} />{/if}{/key}
    </Dialog>
  {/if}
{/snippet}

<Panel title="Device Security" from="Privacy & Security" {onback} {dialogs} end={help}>
  {#if ready}
    <PreferencesPage fill>
      <div class="cards">
        {#each CARDS as c (c.title)}
          <button class="adw-boxed-list" onclick={() => (card = c)}>
            {@render shield(c.icon)}
            <span class="title">{c.title}</span>
            <span class="caption">{c.text}</span>
          </button>
        {/each}
      </div>
      <Group title="Security Events">
        <div class="adw-boxed-list events"><StatusPage icon={recent} title="No Events" compact /></div>
      </Group>
    </PreferencesPage>
  {:else}
    <div class="loading"><Spinner size={64} /></div>
  {/if}
</Panel>

<style>
  .loading { flex: 1; display: grid; place-items: center; }
  .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .cards button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 24px 12px; text-align: center; }
  .cards button:hover { background: color-mix(in srgb, currentColor 15%, transparent); }
  .cards button:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  :global(:root[data-focus-ring]) .cards button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .round { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; color: var(--adw-success); background: color-mix(in srgb, var(--adw-success) 25%, transparent); }
  .round .sym { width: 32px; height: 32px; }
  .cards .round { margin-bottom: 6px; }
  .title { font-weight: bold; line-height: 18px; }
  .caption { font-size: .8333em; line-height: 17px; }
  .events { flex: 1; display: grid; }
  .events > :global(*) { opacity: .55; }
  .more { display: flex; flex-direction: column; align-items: center; gap: 24px; margin: 12px 24px 24px; text-align: center; }
  h2 { margin: 0; font-size: 136%; font-weight: 800; }
  p { margin: 0; }
  .about { margin: 12px 24px 24px; white-space: pre-line; line-height: 17.6px; outline: none; }
</style>
