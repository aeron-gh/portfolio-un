<svelte:options css="injected" />

<script lang="ts">
  // The window that adds an account: goaproviderdialog.c, goaauthflowbutton.c and the page of each provider.
  // Nothing typed here is saved or sent: it is gone with the window.
  import { onDestroy, onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { realName } from '../../system/account.svelte';
  import { authorize } from '../../system/polkit.svelte';
  import Banner from '../adw/Banner.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import Dialog from '../adw/Dialog.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import Spinner from '../adw/Spinner.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import Toast from '../adw/Toast.svelte';
  import { icon } from '../icons';
  import browser from './art/web-browser-symbolic.svg?url';
  import Group from './Group.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { failure, hostOf, isEmail, isReady, TLS, type Provider } from './providers';

  let { provider, onclose }: { provider: Provider; onclose: () => void } = $props();
  const id = $derived(provider.id);
  const fields = $derived((provider.groups ?? []).flatMap((g) => g.fields));

  // svelte-ignore state_referenced_locally
  let typed = $state<Record<string, string>>(Object.fromEntries(fields.map((f) => [f.id, f.id === 'name' ? realName() : ''])));
  let tls = $state<Record<string, number>>({ imapTls: 1, smtpTls: 1 });
  let busy = $state(false);
  let failed = $state(false);
  let error = $state(''); // it stays while the banner slides away
  let searching = $state(false);
  let chosen = $state(false); // Use Organization Account
  let toast = $state({ text: '', n: 0 });
  let root = $state<HTMLElement>();
  const ready = $derived(isReady(id, typed) && !busy && !failed);

  let timer = 0;
  /** No server answers a page, so looking for one takes a second and fails. */
  function later(what: () => void, ms = 1000) {
    clearTimeout(timer);
    timer = window.setTimeout(what, ms);
  }
  onDestroy(() => clearTimeout(timer));
  onMount(() => root?.querySelector('input')?.select()); // gtk_widget_grab_focus selects the text

  /** What a message lacks in width. The window grows by it, as AdwToastOverlay asks for its room. */
  let missing = $state(0);
  $effect(() => {
    const title = toast.n ? root?.querySelector('.toast .title') : null;
    missing = title ? title.scrollWidth - title.clientWidth : 0;
  });

  let message = $state(0); // the width the banner asks for

  const say = (text: string) => (toast = { text, n: toast.n + 1 });
  /** Looks for the servers behind what was typed: loginflow2_query and goa_mail_client_discover. */
  function search(wait: number, answer: string) {
    later(() => {
      searching = true;
      later(() => {
        searching = false;
        say(answer);
      });
    }, wait);
  }
  function changed(field: string) {
    failed = false;
    if (id === 'exchange' && field === 'email' && isEmail(typed.email)) {
      const at = typed.email.indexOf('@');
      [typed.user, typed.server] = [typed.email.slice(0, at), typed.email.slice(at + 1)];
    } else if (id === 'email' && field === 'email') {
      typed.imapServer = typed.imapUser = typed.smtpServer = typed.smtpUser = '';
      tls.imapTls = tls.smtpTls = 1;
    } else if (id === 'email' && field === 'password' && typed.password && isEmail(typed.email)) {
      typed.imapPassword = typed.smtpPassword = typed.password;
    }
    if (id === 'email' && /Password|^name|^password/.test(field)) return; // these leave the search alone
    clearTimeout(timer);
    searching = false;
    if (id === 'email' && field === 'email' && isEmail(typed.email)) search(0, 'Unable to auto-detect IMAP and SMTP settings');
    if (id === 'owncloud' && hostOf(typed.server)) search(250, failure(id, typed));
  }
  const fail = (why: string) => ([busy, failed, error] = [false, true, why]);
  async function signIn() {
    if (!ready && !failed) return;
    [busy, failed] = [true, false];
    if (id === 'kerberos' && !(await authorize('realm'))) return fail('Operation was cancelled');
    later(() => fail(failure(id, typed)));
  }
  /** ponytail: the browser never comes back with an account, so the window waits until it is closed. */
  function wait(copy: boolean) {
    busy = true;
    if (!copy) return;
    navigator.clipboard?.writeText(provider.link!).catch(() => {});
    say('Copied to clipboard');
  }
</script>

{#snippet none()}{/snippet}
{#snippet flow(on: boolean)}
  <div class="flow" class:off={!on}>
    <div class="ways" class:busy>
      <ButtonRow title="Sign In…" suggested first={on && !provider.groups} disabled={!on || busy} onactivate={() => wait(false)} />
      <ButtonRow title="Copy Link" start={icon('edit-copy-symbolic')} disabled={!on || busy} onactivate={() => wait(true)} />
      <p>Copy the authorization URL to continue with a specific web browser.</p>
    </div>
    {#if busy}<div class="waiting" in:fade={{ duration: 200 }}><Spinner size={32} /></div>{/if}
  </div>
{/snippet}
{#snippet looking()}<span class="looking">{#if searching}<Spinner size={24} />{/if}</span>{/snippet}

<Dialog title={provider.title} width={provider.size?.[0] ?? Math.max(360 + missing, message)} height={provider.size?.[1]} header={provider.groups ? undefined : none} {onclose}>
  <div class="main" bind:this={root}>
    <div class="bar"><Banner title={error} button="Try Again" suggested={false} shown={failed} bind:natural={message} onbutton={signIn} /></div>
    {#if !provider.groups}
      <StatusPage icon={browser} title={provider.title} description="Sign in to {provider.name} with your browser">{@render flow(true)}</StatusPage>
    {:else}
      <div class="form" class:busy={busy && provider.link === undefined} inert={busy}>
        <PreferencesPage description={provider.description} foot={provider.link === undefined} fill={!!provider.choice}>
          {#if provider.choice}
            <div class="adw-boxed-list"><SwitchRow {...provider.choice} checked={chosen} onchange={(on) => (chosen = on)} /></div>
          {/if}
          {#each provider.choice && !chosen ? [] : provider.groups as group, i (i)}
            {#snippet rows()}
              <div class="adw-boxed-list">
                {#each group.fields as f (f.id)}
                  {#if f.tls}<ComboRow title={f.title} items={TLS} bind:selected={tls[f.id]} />
                  {:else}<EntryRow joined title={f.title} password={f.password} bind:value={typed[f.id]} oninput={() => changed(f.id)} onactivate={signIn} end={(id === 'email' && f.id === 'email') || id === 'owncloud' ? looking : undefined} />{/if}
                {/each}
              </div>
              {#if group.note}<p class="note" class:titled={group.title || group.description}>{group.note}</p>{/if}
            {/snippet}
            {#if group.title || group.description}<Group title={group.title} description={group.description}>{@render rows()}</Group>{:else}<div>{@render rows()}</div>{/if}
          {/each}
          {#if provider.link !== undefined}<div class="last">{@render flow(!!provider.choice && (!chosen || !!typed.tenant))}</div>{/if}
        </PreferencesPage>
      </div>
      {#if provider.link === undefined}
        <div class="actions"><button class="adw-button text suggested pill" style:min-width="111px" disabled={!ready} onclick={signIn}>Sign In</button></div>
      {/if}
    {/if}
    {#if toast.n}{#key toast.n}<Toast title={toast.text} ondismiss={() => (toast.n = 0)} />{/key}{/if}
  </div>
</Dialog>

<style>
  .main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .bar { margin: -3px 0 3px; } /* the banner is a second top bar: .collapse-spacing */
  .form { flex: 1; min-height: 0; display: flex; }
  .form.busy { filter: opacity(50%); }
  .last { display: flex; align-items: end; justify-content: center; }
  .note { margin: 12px 0 0; opacity: .55; }
  .titled { margin-top: 6px; } /* the group adds 6px */
  .actions { flex: none; display: flex; justify-content: center; padding: 12px; }
  /* GoaAuthflowButton: the buttons, or a spinner in their place while the browser is asked. */
  .flow { position: relative; width: 336px; max-width: 100%; }
  .ways { display: flex; flex-direction: column; gap: 12px; }
  .ways.busy { visibility: hidden; }
  .ways p { margin: 6px 0 0; text-wrap: balance; font-size: 82%; line-height: 17px; text-align: center; }
  .flow:not(.off) { top: .25px; left: .25px; } /* back on whole pixels in a status page */
  .last .flow { flex: 1; inset: 0; }
  .off p { filter: opacity(50%); }
  .waiting { position: absolute; inset: 0; display: grid; place-items: center; opacity: .5; } /* it is insensitive while it waits */
</style>
