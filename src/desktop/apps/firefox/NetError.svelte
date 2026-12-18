<svelte:options css="injected" />

<script lang="ts">
  // about:neterror's <net-error-card> layout (security.certerrors.felt-privacy-v1), strings from netError.ftl
  import type { Kind } from './session.svelte';
  import noConnection from './icons/no-connection.svg?url';
  import reload from './icons/reload.svg?url';
  import securityError from './icons/security-error.svg?url';

  let { kind, url, onretry }: { kind: Kind; url: string; onretry: () => void } = $props();

  const host = $derived(kind === 'dnsNotFound' ? new URL(url).hostname : new URL(url).host); // the port shows, as in "127.0.0.1:8009"
  const blocked = $derived(`To protect your security, ${host} will not allow Firefox to display the page if another site has embedded it. To see this page, you need to open it in a new window.`);
  // aboutNetErrorHelpers.mjs getLoopbackInfo: this computer's own address has hints of its own
  const hints = $derived.by(() => {
    const { hostname, port, protocol } = new URL(url);
    const ip = hostname === '[::1]' || /^127(\.\d+){3}$/.test(hostname);
    if (kind !== 'connectionFailure' || !(ip || /(^|\.)localhost$/.test(hostname))) return [
      'The site could be temporarily unavailable or too busy. Try again in a few moments.',
      'If you are unable to load any pages, check your computer’s network connection.',
      'If your computer or network is protected by a firewall or proxy, make sure that Firefox is permitted to access the web.',
    ];
    const n = port || (protocol === 'https:' ? 443 : 80);
    return [
      `Nothing is accepting connections on port ${n}. Check that your local server is running.`,
      `If it is running, check that it is using port ${n}.`,
      ...(ip ? ['Check that the server accepts connections on this address. Some servers listen only on [::1] or only on 127.0.0.1.'] : []),
    ];
  });
  let button = $state<HTMLButtonElement>();
  $effect(() => button?.focus()); // the page focuses its first button, so its ring shows at once
</script>

<div class="page">
  <article>
    <div class="art">
      <img class:wide={kind === 'connectionFailure' || kind === 'netTimeout'} src={kind === 'connectionFailure' || kind === 'netTimeout' ? noConnection : securityError} alt="" />
    </div>
    <div class="text">
      {#if kind === 'dnsNotFound'}<!-- the search-cta rollout's page for a name that does not resolve -->
        <h1>This site can’t be reached</h1>
        <p>Could not connect to the server at <strong>{host}</strong>.</p>
        <h2>Try these steps:</h2>
        <ul><li>Double-check the website address</li><li>Search the web to find the site</li></ul>
        <div class="buttons">
          <button bind:this={button} onclick={onretry}><img src={reload} alt="" /><span><u>R</u>eload</span></button>
        </div>
        <p class="small code">Error code: dnsNotFound</p>
        <p class="small"><a href="https://support.mozilla.org/1/firefox/162.0/Linux/en-US/server-not-found-connection-problem" target="_blank" rel="noopener">Learn more</a></p>
      {:else if kind === 'blocked'}
        <h1>Firefox Can’t Open This Page</h1>
        <p class="intro">{blocked}</p>
        <h3>What can you do about it?</h3>
        <p>{blocked}</p>
      {:else}
        {#if kind === 'netTimeout'}
          <h1>The connection has timed out</h1>
          <p class="intro">The server at <strong>{host}</strong> is taking too long to respond.</p>
        {:else}
          <h1>Unable to connect</h1>
          <p class="intro">Firefox can’t connect to the server at <strong>{host}</strong></p>
        {/if}
        <h3>What can you do about it?</h3>
        <ul class="list">{#each hints as item (item)}<li>{item}</li>{/each}</ul>
        <div class="buttons end">
          <button class="primary" bind:this={button} onclick={onretry}><span>Try Again</span></button>
        </div>
      {/if}
    </div>
  </article>
</div>

<style>
  /* aboutNetError.css, error-pages.css and design tokens: Firefox's own palette, not Yaru's */
  .page {
    --text: #180e30; --accent: #764edd; --button-text: #161423;
    position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center;
    background: #f7f6fb; color: var(--text); font: 15px/18px var(--font); color-scheme: light;
  }
  :global(.dark) .page { --text: #f2f0f8; --accent: #b89cff; --button-text: #fcfbff; background: #131215; color-scheme: dark; }
  article { display: flex; width: min(100%, 720px); margin-top: 150px; padding-bottom: 30px; box-sizing: border-box; }
  .art img { width: 131.25px; margin: 30px 37.5px 0 0; }
  .art img.wide { width: 195px; } /* 13em */
  .text { flex: 1; min-width: 0; }
  /* Firefox rounds Ubuntu Sans' line spacing up to whole pixels: these are its heights, not Chrome's */
  h1 { margin: 16.08px 0; font-size: 24px; font-weight: 600; line-height: 29px; }
  h2 { margin: 18.26px 0; font-size: 22px; font-weight: 600; line-height: 27px; }
  h3 { margin: 17px 0 7.5px; font-size: 17px; font-weight: 600; line-height: 20px; }
  p { margin: 15px 0; }
  .intro { margin-bottom: 30px; }
  ul { display: flex; flex-direction: column; gap: 1.875px; margin: 0 0 30px; padding-left: 15px; }
  li { margin: 0 0 7.5px 3px; padding-left: 4.5px; } /* Firefox: 7.5px padding. Chrome hangs bullets off the border */
  .list { margin-top: 15px; padding-left: 15px; }
  .list li { padding-left: 7.5px; margin: 0 0 7.5px; }
  .buttons { display: flex; gap: 7.5px; margin-top: 15px; }
  .buttons.end { justify-content: flex-end; }
  button {
    display: flex; align-items: center; gap: 7.5px; min-height: 32px; padding: 3.75px 15px; box-sizing: border-box;
    border: 1px solid var(--accent); border-radius: 24px; background: transparent; color: var(--button-text);
    font: 600 15px var(--font);
  }
  button:hover { background: light-dark(#d2c8ec, #75669f); }
  button:active { background: light-dark(#b6aad9, #9687c0); }
  button:focus-visible, button:focus { outline: 2px solid var(--accent); outline-offset: 2px; }
  button.primary { border-color: transparent; background: var(--accent); color: light-dark(#fff, #252428); }
  button.primary:hover { background: light-dark(#5939a8, #d4c1ff); }
  button.primary:active { background: light-dark(#3e2976, #eaddff); }
  button img { width: 16px; height: 16px; }
  :global(.dark) button img { filter: invert(1); }
  u { text-decoration: underline; }
  .small { margin: 0; font-size: 13px; line-height: 19.5px; }
  .code { margin-top: 30px; }
  a { color: var(--accent); }
</style>
