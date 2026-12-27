<svelte:options css="injected" />

<script lang="ts">
  // aboutDialog.xhtml with the official branding (branding/aboutDialog.css)
  import { onMount, tick } from 'svelte';
  import { icon } from '../icons';
  import { useWindow } from '../../wm/window-context';
  import { close, minimize, toggleMaximize } from '../../wm/wm.svelte';
  import type { AppProps } from '../registry';
  import logo from './icons/about-logo.png?url';
  import logo2x from './icons/about-logo@2x.png?url';
  import wordmark from './icons/about-wordmark.svg?url';
  import { open } from './session.svelte';

  let { winId }: AppProps = $props();
  const w = useWindow();
  let root: HTMLElement;
  onMount(() => void tick().then(() => root.focus({ preventScroll: true })));

  const UTM = 'utm_source=firefox-browser&utm_medium=firefox-desktop&utm_campaign=about-dialog';
  const MOZILLA = `https://www.mozilla.org/?${UTM}`;
  const maximized = $derived(w.win.state === 'maximized');
  const onBar = (e: Event) => !(e.target as Element).closest('button');
  const go = (url: string) => (e: MouseEvent) => (e.preventDefault(), void open(url));
</script>

{#snippet button(label: string, name: string, act: () => void)}
  <button class="titlebutton" aria-label={label} onclick={act}><span style:--i="url({icon(name)})"></span></button>
{/snippet}

{#snippet link(text: string, url: string, cls = '')}
  <a class="text-link {cls}" href={url} onclick={go(url)}>{text}</a>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="about" tabindex="-1" bind:this={root} onkeydown={(e) => e.key === 'Escape' && (e.preventDefault(), close(winId))}>
  <!-- aboutDialog.js: Escape closes the window -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="titlebar" onpointerdown={(e) => onBar(e) && w.startMove(e)} ondblclick={(e) => onBar(e) && toggleMaximize(winId)}>
    <span class="title">About Mozilla Firefox</span>
    {@render button('Minimize', 'window-minimize-symbolic', () => minimize(winId))}
    {@render button(maximized ? 'Restore' : 'Maximize', maximized ? 'window-restore-symbolic' : 'window-maximize-symbolic', () => toggleMaximize(winId))}
    {@render button('Close', 'window-close-symbolic', () => close(winId))}
  </div>
  <div class="container" role="dialog" aria-label="About Mozilla Firefox">
    <div class="client">
      <div class="left" style:--logo="image-set(url({logo}) 1x, url({logo2x}) 2x)"></div>
      <div class="right" style:--wordmark="url({wordmark})">
        <div class="line"><span class="version">162.0 (64-bit)</span>{@render link('What’s new', `https://www.firefox.com/en-US/firefox/162.0/releasenotes/?${UTM}`, 'notes')}</div>
        <p class="blurb plain">Mozilla Firefox Snap for Ubuntu</p>
        <p class="blurb plain">canonical-002 - 1.0</p>
        <p class="blurb">Firefox is designed by {@render link('Mozilla', MOZILLA)}, a {@render link('global community', 'https://www.mozilla.org/credits/')} working together to keep the Web open, public and accessible to all.</p>
        <p class="blurb">Want to help? {@render link('Make a donation', 'https://foundation.mozilla.org/?form=firefox-about')}, {@render link('share Firefox', 'about:referrals')}, or {@render link('get involved!', `https://www.mozilla.org/contribute/?${UTM}`)}</p>
      </div>
    </div>
    <div class="bottom">
      <div class="links">
        {@render link('Licensing Information', 'about:license', 'bottom-link')}
        {@render link('Terms of Use', 'https://www.mozilla.org/about/legal/terms/firefox/', 'bottom-link')}
        {@render link('Privacy Notice', `https://www.mozilla.org/privacy/firefox/?${UTM}`, 'bottom-link')}
      </div>
      <p class="trademark">Firefox and the Firefox logos are trademarks of the Mozilla Foundation.</p>
    </div>
  </div>
</div>

<style>
  .about { text-rendering: geometricPrecision; outline: none; display: flex; flex-direction: column; height: 100%; font: 14.6667px/1.5 var(--font); }

  /* headerbar.default-decoration: 28px tall in 4px of padding, a 1px line below. */
  /* No Motif hints from Firefox, so on Wayland GTK draws headerbar.default-decoration (gtk3-Yaru.css) */
  .titlebar {
    position: relative; display: flex; justify-content: flex-end; align-items: center; gap: 8px; min-height: 28px; padding: 4px 5px 4px 4px;
    box-sizing: content-box; /* GTK adds padding and border outside min-height: 28 + 8 + 1 = 37px */
    background: #ebebeb; color: #3d3d3d; border-bottom: 1px solid #bdbdbd; box-shadow: inset 0 1px rgb(255 255 255 / .8);
    line-height: normal; transition: background-color 200ms ease-out;
  }
  :global(.window.backdrop) .titlebar { background: #fafafa; border-color: #d1d1d1; }
  :global(:root[data-style='dark'] .window) .titlebar { background: #222; color: #f7f7f7; border-color: #181818; box-shadow: inset 0 1px rgb(247 247 247 / .07); }
  :global(:root[data-style='dark'] .window.backdrop) .titlebar { background: #2c2c2c; border-color: #1c1c1c; }
  :global(.window.backdrop) .titlebar > * { opacity: .5; } /* GTK3's backdrop labels and icons */
  .title { position: absolute; left: 0; right: 0; text-align: center; font-weight: bold; pointer-events: none; padding: 0 12px; }
  .titlebutton { position: relative; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; color: inherit; background: none; }
  /* -gtk-gradient(radial ... 0.4166): a solid round disc 83% as wide as the button */
  .titlebutton { --tint: rgb(61 61 61 / .1); background: radial-gradient(circle closest-side, var(--tint) 83.33%, transparent 83.33%); }
  .titlebutton:hover { --tint: rgb(61 61 61 / .15); }
  .titlebutton:hover:active { --tint: rgb(61 61 61 / .25); }
  :global(:root[data-style='dark'] .window) .titlebutton { --tint: rgb(247 247 247 / .1); }
  :global(:root[data-style='dark'] .window) .titlebutton:hover { --tint: rgb(247 247 247 / .15); }
  :global(:root[data-style='dark'] .window) .titlebutton:hover:active { --tint: rgb(247 247 247 / .25); }
  .titlebutton span { width: 16px; height: 16px; background: currentColor; mask: var(--i) center / contain no-repeat; }

  :global(.window:not(.maximized, .tiled)) .titlebar { border-radius: 15px 15px 0 0; } /* its light top line follows the corners */
  .container { flex: 1; display: flex; flex-direction: column; background: #20123a; color: #fff; color-scheme: dark; }
  .client { flex: 1 0 auto; display: flex; padding: 10px 0 15px; }
  .left { flex: 1; min-width: 210px; min-height: 240px; margin: 20px 0 0 30px; background: var(--logo) center 40px / 192px auto no-repeat; }
  .right { position: relative; display: flex; flex-direction: column; flex: none; width: 430px; margin: 20px 30px 0; padding-top: 76px; } /* a vbox: margins never merge */
  .right::before { content: ''; position: absolute; top: 0; left: 0; width: 197.45px; height: 44px; background: currentColor; mask: var(--wordmark) 0 0 / auto 44px no-repeat; }
  .line { display: flex; }
  .version { margin: 1.8333px 3.6667px 1.8333px 0; font-weight: bold; user-select: text; cursor: text; }
  .notes { margin: 1.8333px 3.6667px; }
  .blurb { margin: 1.8333px 3.6667px 10px 0; }
  .plain { margin-block: 0; }
  .text-link { color: inherit; text-decoration: underline; cursor: pointer; }
  .bottom { padding: 15px 10px; background: hsl(235 43% 10% / .5); }
  .links { display: flex; justify-content: center; }
  .bottom-link { margin: 0 40px; text-align: center; }
  .trademark { margin: 10px 0; font-size: 9px; text-align: center; color: #999; }
</style>
