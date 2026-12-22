<svelte:options css="injected" />

<script lang="ts">
  // The account button's panel while signed out (browser.xhtml #PanelUI-fxa)
  import device from './icons/device-phone.svg?url';
  import kit from './icons/kit-signed-out.svg?url';
  import monitor from './icons/monitor.svg?url';
  import relay from './icons/relay.svg?url';
  import sync from './icons/sync.svg?url';
  import vpn from './icons/vpn.svg?url';
  import Panel, { rows, type PanelProps } from './Panel.svelte';

  let { anchor, act, onclose }: PanelProps = $props();
  const privacy = [
    { icon: monitor, title: 'Stay Ahead of Identity Theft', text: 'Get alerts about data breaches', url: 'https://monitor.mozilla.org/' },
    { icon: relay, title: 'Keep Your Email Private', text: 'Helps prevent spam in your inbox', url: 'https://relay.firefox.com/' },
    { icon: vpn, title: 'Hide Your Location with Mozilla VPN', text: 'Get extra protection across devices', url: 'https://www.mozilla.org/products/vpn/' },
  ];
</script>

<Panel {anchor} {onclose} views={{ main: { body: main } }} />

{#snippet main()}
  <div class="card signed-out">
    <img src={kit} alt="" />
    <div class="text">
      <span class="heading">Sign in to sync</span>
      <span class="small">Get your data everywhere</span>
    </div>
    <button class="btn" onclick={onclose}>Sign in</button>
  </div>
  <div class="wide">
    {@render rows([
      { head: 'Secure sync' },
      { label: 'Sync Your Data', icon: sync },
      { label: 'Get Firefox for Android or iOS', icon: device, run: () => act.open('https://www.firefox.com/mobile/', true) },
      'sep',
      { head: 'Privacy tools' },
    ], onclose)}
    {#each privacy as p (p.title)}
      <button class="item" onclick={() => (onclose(), act.open(p.url, true))}>
        <span class="i" style:--i="url({p.icon})"></span>
        <span class="text two"><span>{p.title}</span><span class="small">{p.text}</span></span>
      </button>
    {/each}
  </div>
{/snippet}

<style>
  .signed-out { display: flex; align-items: center; gap: 7.3333px; margin: 0 11px 11px; padding: 10px; }
  .signed-out img { width: 32px; flex: none; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1.8333px; line-height: 18px; white-space: nowrap; }
  .text.two { gap: 0; }
  .small { position: relative; top: 1px; font-size: 13.2px; line-height: 16px; color: color-mix(in srgb, currentColor 69%, transparent); }
  .signed-out .btn { height: 24px; padding: 2px 12px 0; font-size: 13.2px; }
  .wide :global(.item) { gap: 11px; }
</style>
