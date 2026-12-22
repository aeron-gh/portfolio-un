<svelte:options css="injected" />

<script lang="ts">
  // The shield's panel (browser-trustPanel.js, controlcenter/panel.css)
  import arrow from './icons/arrow-right.svg?url';
  import info from './icons/info.svg?url';
  import broken from './icons/security-broken.svg?url';
  import lock from './icons/security.svg?url';
  import check from './icons/shield-check.svg?url';
  import cross from './icons/shield-cross.svg?url';
  import warning from './icons/shield-warning.svg?url';
  import Panel, { rows, type PanelProps } from './Panel.svelte';
  import { unprotected } from './session.svelte';
  import { isSecure, siteName } from './url';

  let { anchor, tab, act, onclose }: PanelProps = $props();
  let path = $state(['main']);
  const host = $derived(siteName(tab.url));
  const failed = $derived(tab.kind !== 'site'); // an error page: its switch is greyed
  const secure = $derived(isSecure(tab.url) && (!failed || tab.kind === 'blocked'));
  const off = $derived(!!unprotected[host]);
  const insecure = $derived(!secure && !failed);
  const card = $derived(
    insecure ? { image: warning, heading: 'Be careful on this site', text: 'Firefox noticed something suspicious.' }
    : off ? { image: cross, heading: 'You turned off protections', text: 'Firefox is off-duty. We suggest turning protections back on.' }
    : { image: secure ? check : warning, heading: 'Firefox is on guard', text: 'You’re protected. If we spot something, we’ll let you know.' },
  );
  // #toggleTrackingProtection: the panel closes and the page loads again
  function toggle(): void {
    unprotected[host] = !off;
    onclose();
    act.reload();
  }
</script>

{#snippet connectionIcon()}
  {#if insecure}<span class="lock"><span class="i" style:--i="url({broken})"></span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="light-dark(#c52d4f, #ffb6bf)" d="M.22.22a.75.75 0 0 1 1.06 0l14.5 14.5a.75.75 0 1 1-1.06 1.06L.22 1.28a.75.75 0 0 1 0-1.06" /></svg></span>
  {:else}<span class="i" style:--i="url({failed ? info : lock})"></span>{/if}
{/snippet}

<Panel
  {anchor} {onclose} bind:path start width={30.81}
  views={{ main: { body: main, bare: true }, connection: { title: `Connection protections for ${host}`, body: connection, foot: more } }}
/>

{#snippet main()}
  <div class="top">
    <div class="row">
      {#if tab.icon && tab.kind === 'site'}<img src={tab.icon} alt="" />{/if}
      <span class="host">{host}</span>
      <button class="item connection" onclick={() => (path = ['main', 'connection'])}>
        {@render connectionIcon()}
        <span class="label">{failed ? 'Connection failure' : secure ? 'Connection secure' : 'Connection not secure'}</span>
        <span class="i nav" style:--i="url({arrow})"></span>
      </button>
    </div>
    <div class="guard" class:off={off && secure} class:warn={!secure}>
      <div class="guard-main">
        <div class="guard-text"><span class="heading">{card.heading}</span><span>{card.text}</span></div>
        <img src={card.image} alt="" />
      </div>
      {#if insecure}
        <div class="guard-text divided">
          <span class="heading">Your connection isn’t secure</span>
          <span>The data you’re sending to this site isn’t encrypted. It could be viewed, stolen, or altered.</span>
        </div>
      {/if}
    </div>
    <div class="etp" class:disabled={failed}>
      <div class="etp-row">
        <span class="heading">Enhanced Tracking Protection is {off ? 'off' : 'on'}</span>
        <button class="toggle" aria-pressed={!off} aria-label="Enhanced Tracking Protection: {off ? 'Off' : 'On'} for {host}" disabled={failed} onclick={toggle}></button>
      </div>
      <span>{off
        ? 'Firefox thinks companies should follow you less. We block as many trackers as we can when you turn on protections.'
        : 'If something looks broken on this site, try turning off protections.'}</span>
    </div>
    <!-- ponytail: always greyed, since a page cannot see another site's cookies -->
    <div class="short">{@render rows(['sep', { label: 'Clear cookies and site data', nav: true, disabled: true }, 'sep', { label: 'Privacy Settings' }], onclose)}</div>
  </div>
{/snippet}

<!-- No "Verified by" line: a page cannot read another site's certificate -->
{#snippet connection()}
  <div class="state">{@render connectionIcon()}<span>{secure ? 'You are securely connected to this site.' : 'You are not securely connected to this site.'}</span></div>
  {#if !secure}
    <p class="why">Your connection to this site is not private. Information you submit could be viewed by others (like passwords, messages, credit cards, etc.).</p>
  {/if}
{/snippet}
{#snippet more()}{@render rows(['sep', { label: 'More site information' }], onclose)}{/snippet}

<style>
  .top { display: flex; flex-direction: column; padding-bottom: 7.3333px; line-height: 18px; } /* flex: margins do not merge */
  .row { display: flex; align-items: center; padding: 7.3333px 0 0 14.6667px; }
  .row > img { width: 16px; height: 16px; margin-right: 3.6667px; }
  .host { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; } /* cropped at its start */
  .connection { width: auto; gap: 3.6667px; }
  .connection .nav { margin-left: 7.3333px; }
  .short :global(.nav) { margin-left: 3px; }
  .short :global(.label) { flex: none; }

  .guard {
    display: flex; flex-direction: column; gap: 14.6667px; margin: 7.3333px 14.6667px; padding: 14.6667px; border-radius: 16px;
    border: 1px solid light-dark(rgb(0 0 0 / .06), rgb(255 255 255 / .12)); background: light-dark(#eaddff, #3e315f);
  }
  .guard.off { background: light-dark(#e3e2e7, #312f33); }
  .guard.warn { border-color: light-dark(#b7b6ba, #949297); background: none; }
  .guard-main { display: flex; gap: 14.6667px; }
  .guard-main img { width: 56px; height: 56px; flex: none; }
  .guard-text { flex: 1; display: flex; flex-direction: column; gap: 7.3333px; }
  .divided { padding-top: 14.6667px; border-top: 1px solid light-dark(#b7b6ba, #949297); }

  .etp { display: flex; flex-direction: column; gap: 11px; margin: 14.6667px 8px; padding: 0 8px; }
  .etp.disabled { opacity: .5; }
  .etp-row { display: flex; justify-content: space-between; align-items: center; }
  .toggle {
    width: 32px; height: 16px; margin: 1px 0; padding: 0; box-sizing: border-box; border: 1px solid light-dark(#252428, #949297); border-radius: 9999px;
    background: color-mix(in srgb, currentColor 0%, transparent);
  }
  .toggle::before { content: ''; display: block; width: 12px; height: 12px; margin: 1px; border-radius: 50%; background: light-dark(#252428, #949297); transition: translate 100ms; }
  .toggle:hover:enabled { background: color-mix(in srgb, currentColor 17%, transparent); }
  .toggle[aria-pressed='true'] { border-color: transparent; background: var(--accent) border-box; }
  .toggle[aria-pressed='true']:hover:enabled { background: color-mix(in srgb, black 10%, var(--accent)) border-box; }
  .toggle[aria-pressed='true']::before { translate: 16px; background: var(--field-focus-bg); }

  .lock { position: relative; flex: none; }
  .lock svg { position: absolute; inset: 0; }
  .state { display: flex; align-items: center; gap: 8px; margin: 0 8px; padding: 14.6667px 8px; line-height: 18px; }
  .why { margin: 0 8px; padding: 0 8px 8px; line-height: 18px; }
</style>
