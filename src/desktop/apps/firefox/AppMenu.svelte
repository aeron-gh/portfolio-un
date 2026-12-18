<svelte:options css="injected" />

<script lang="ts" module>
  /** appmenu-fxa-sign-in-promo: dismissed once, it stays a "Sync and Save Data" row. */
  const promo = $state({ dismissed: false });
</script>

<script lang="ts">
  // The ☰ panel (browser.xhtml #appMenu-mainView, panelUI-shared.css) with Nova's 24px corners
  import { onMount } from 'svelte';
  import { openLayer } from '../../system/layers.svelte';
  import back from './icons/arrow-left.svg?url';
  import arrow from './icons/arrow-right.svg?url';
  import close from './icons/close.svg?url';
  import fullscreen from './icons/fullscreen.svg?url';
  import kit from './icons/kit-signed-out.svg?url';
  import plus from './icons/add-circle-fill.svg?url';
  import minus from './icons/subtract-circle-fill.svg?url';
  import openNew from './icons/open-in-new.svg?url';
  import { parts } from './Menu.svelte';

  type Actions = {
    newTab: () => void; newWindow: () => void; quit: () => void; about: () => void; openPage: (url: string) => void;
    zoom: (step: -1 | 0 | 1) => void;
  };
  // web: the page is a site, so the Report items apply to it.
  let { anchor, zoom, web, act, onclose }: { anchor: HTMLElement; zoom: number; web: boolean; act: Actions; onclose: () => void } = $props();
  let el = $state<HTMLElement>();
  let at = $state({ right: 0, top: 0 });
  onMount(() => {
    const layer = openLayer();
    el!.showPopover(); // the top layer: a real panel is not cut off at its window's edge
    const r = anchor.getBoundingClientRect();
    at = { right: innerWidth - r.right + 4.3333, top: r.bottom };
    return layer.close;
  });
  // PanelMultiView keyNavigation: the panel has the keys while it is open.
  function onkeydowncapture(e: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key !== 'Escape' && !step) return;
    e.preventDefault();
    e.stopPropagation();
    if (!step) return onclose();
    const rows = [...el!.querySelectorAll<HTMLElement>('.view:not([inert]) button:not(:disabled)')];
    const i = rows.indexOf(document.activeElement as HTMLElement);
    rows[i < 0 && step < 0 ? rows.length - 1 : (i + step + rows.length) % rows.length].focus();
  }
  // A press outside closes it and still reaches what it hit. The button closes it by itself.
  const outside = (e: PointerEvent) => !el?.contains(e.target as Node) && !anchor.contains(e.target as Node) && onclose();
  let view = $state<'main' | 'help'>('main');

  type Item = { label: string; key?: string; keys?: string; nav?: boolean; disabled?: boolean; run?: () => void } | 'sep';
  const run = (fn?: () => void) => () => (onclose(), fn?.()); // an item with no page here only closes the panel
  const main: Item[] = [
    { label: 'New Tab', keys: 'Ctrl+T', run: run(act.newTab) },
    { label: 'New Window', keys: 'Ctrl+N', run: run(act.newWindow) },
    { label: 'New Private Window', keys: 'Ctrl+Shift+P' },
    'sep',
    { label: 'History', nav: true },
    { label: 'Bookmarks', nav: true },
    { label: 'Tab groups', nav: true },
    { label: 'Downloads', keys: 'Ctrl+Shift+Y' },
    { label: 'Passwords' },
    { label: 'Extensions and Themes', keys: 'Ctrl+Shift+F' },
    'sep',
    { label: 'Print…', keys: 'Ctrl+P' },
    { label: 'Save Page As…', keys: 'Ctrl+S' },
    { label: 'Translate Page…', disabled: true },
    { label: 'Find in Page…', keys: 'Ctrl+F' },
  ];
  const tools: Item[] = [
    { label: 'Settings' },
    { label: 'More Tools', nav: true },
    { label: 'Help and Report', nav: true, run: () => (view = 'help') },
  ];
  // #PanelUI-helpItems, with the switch-device promo between Share Ideas and About
  const help = $derived<Item[]>([
    { label: 'Get Help', key: 'h', run: run(() => act.openPage('https://support.mozilla.org/1/firefox/162.0/Linux/en-US/firefox-help')) },
    { label: 'Report Broken Site', nav: true, disabled: !web },
    { label: 'Report Deceptive Site…', key: 'd', disabled: !web },
    'sep',
    { label: 'Troubleshoot Mode…', key: 'M' },
    { label: 'More Troubleshooting Information', key: 't' },
    'sep',
    { label: 'Share Ideas and Feedback…', key: 'S', run: run(() => act.openPage('https://connect.mozilla.org/')) },
  ]);
</script>

<svelte:window onpointerdown={outside} {onkeydowncapture} onblur={onclose} />

{#snippet items(list: Item[])}
  {#each list as item, i (i)}
    {#if item === 'sep'}
      <div class="sep" role="separator"></div>
    {:else}
      <button class="item" disabled={item.disabled} onclick={item.run ?? run()}>
        <span class="label">{#if item.key}{@const [a, k, b] = parts(item.label, item.key)}{a}<u>{k}</u>{b}{:else}{item.label}{/if}</span>
        {#if item.keys}<span class="keys">{item.keys}</span>{/if}
        {#if item.nav}<span class="i nav" style:--i="url({arrow})"></span>{/if}
      </button>
    {/if}
  {/each}
{/snippet}

<!-- PanelMultiView: the subview slides in over 150ms, and the panel keeps the height of the taller view -->
<div class="panel" popover="manual" role="menu" tabindex="-1" bind:this={el} style:right="{at.right}px" style:top="{at.top}px" style:--top="{at.top}px">
  <div class="view main" class:off={view !== 'main'} inert={view !== 'main'}>
    {#if promo.dismissed}
      <div class="item fxa"><span class="label">Sync and Save Data</span><button class="signin" onclick={run()}>Sign In</button></div>
    {:else}
      <div class="promo">
        <img src={kit} alt="" />
        <div class="promo-text">
          <span class="heading">Sync your data everywhere</span>
          <button class="link" onclick={run()}>Sign in</button>
        </div>
        <button class="dismiss" title="Dismiss" aria-label="Dismiss" onclick={() => (promo.dismissed = true)}><span class="i" style:--i="url({close})"></span></button>
      </div>
    {/if}
    <div class="sep zap" role="separator"></div>
    {@render items(main)}
    <div class="item zoom">
      <span class="label">Zoom</span>
      <button class="ctl" title="Zoom out (Ctrl+-)" onclick={() => act.zoom(-1)}><span class="i" style:--i="url({minus})"></span></button>
      <button class="ctl pct" title="Reset zoom level (Ctrl+0)" onclick={() => act.zoom(0)}>{Math.round(zoom * 100)}%</button>
      <button class="ctl" title="Zoom in (Ctrl++)" onclick={() => act.zoom(1)}><span class="i" style:--i="url({plus})"></span></button>
      <button class="ctl full" title="Display the window in full screen (F11)"><span class="i" style:--i="url({fullscreen})"></span></button>
    </div>
    <div class="sep" role="separator"></div>
    {@render items(tools)}
    <div class="sep" role="separator"></div>
    <button class="item" onclick={run()}><span class="label">Share Firefox</span><span class="i share" style:--i="url({openNew})"></span></button>
    <div class="sep" role="separator"></div>
    <button class="item" onclick={run(act.quit)}><span class="label">Quit</span><span class="keys">Ctrl+Q</span></button>
  </div>
  <div class="view help" class:off={view !== 'help'} inert={view !== 'help'}>
    <div class="header">
      <button class="back" title="Back" aria-label="Back" onclick={() => (view = 'main')}><span class="i" style:--i="url({back})"></span></button>
      <h1>Help and Report</h1>
    </div>
    <div class="sep first" role="separator"></div>
    {@render items(help)}
    <!-- moz-promo, shown because Nova is on (panelUI.js) -->
    <div class="device">
      <div class="device-box">
        <span>Getting a new device soon? Take Firefox with you!</span>
        <button class="link" onclick={run(() => act.openPage('https://support.mozilla.org/kb/how-do-i-set-sync-up-on-my-computer'))}>How to migrate your data</button>
      </div>
    </div>
    <div class="sep" role="separator"></div>
    {@render items([{ label: 'About Firefox', key: 'A', run: run(act.about) }])}
  </div>
</div>

<style>
  .panel {
    position: fixed; inset: auto; width: calc(25em + 2px); max-height: calc(100vh - var(--top)); margin: 0; padding: 0; box-sizing: border-box;
    display: grid; overflow: hidden auto; scrollbar-width: none;
    background: var(--field-focus-bg); color: var(--field-focus-text); border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
    border-radius: 24px; box-shadow: 0 0 4px hsl(0 0% 0% / .2); font: 14.6667px var(--font); outline: none;
    animation: show 150ms cubic-bezier(.2, 0, 0, 1);
  }
  .view { grid-area: 1 / 1; transition: transform 150ms cubic-bezier(.07, .95, 0, 1), visibility 0s; }
  .main { padding: 8px 0; }
  .help { padding: 0 0 8px; }
  .view.off { visibility: hidden; transition: transform 150ms cubic-bezier(.07, .95, 0, 1), visibility 0s 150ms; }
  .main.off { transform: translateX(-100%); }
  .help.off { transform: translateX(100%); }
  @keyframes show { from { opacity: 0; transform: translateY(-4px) scale(.96); } }
  @media (prefers-reduced-motion: reduce) { .panel { animation: none; } .view { transition: none !important; } }
  .item {
    display: flex; align-items: center; gap: 8px; width: calc(100% - 16px); min-height: 34px; margin: 0 8px; padding: 8px;
    box-sizing: border-box; border: 0; border-radius: 16px; background: none; color: inherit; font: inherit; text-align: start;
  }
  button.item:hover:not(:disabled), .ctl:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  button.item:active:not(:disabled), .ctl:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .item:disabled { color: color-mix(in srgb, currentColor 40%, transparent); }
  .label { flex: 1; line-height: 18px; }
  .keys { color: color-mix(in srgb, currentColor 69%, transparent); }
  .i { display: block; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / contain no-repeat; flex: none; }
  .nav { opacity: .6; }
  .sep { padding: 4px 8px; }
  .sep::before { content: ''; display: block; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); }

  .promo {
    display: flex; gap: 7.3333px; align-items: center; margin: 0 11px 11px; padding: 10px; border-radius: 12px;
    background: light-dark(#e7e1f8, #3e315f); color: light-dark(#271c48, #f5ecff);
  }
  .promo img { width: 32px; flex: none; }
  .promo-text { flex: 1; display: flex; flex-direction: column; gap: 1.8333px; align-items: flex-start; line-height: 18px; }
  .heading { font-weight: 600; }
  .link { padding: 0; border: 0; background: none; color: var(--link); font: inherit; text-decoration: underline; }
  .dismiss { align-self: flex-start; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; }
  .view button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .view .link:focus-visible { outline-offset: 1px; }
  .dismiss:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .fxa .signin { border: 0; border-radius: 16px; padding: 4px 12px; background: color-mix(in srgb, currentColor 13%, transparent); color: inherit; font: inherit; }

  .zoom { gap: 0; }
  .ctl { display: grid; place-items: center; width: 23.3333px; height: 24px; margin: -3px 0 -3px 1.8333px; padding: 0; border: 0; border-radius: 16px; background: none; color: inherit; font: inherit; }
  .pct { width: auto; min-width: calc(2.8em + 7.3333px); height: 25.3333px; margin-block: -3.6667px; }
  .full .i { width: 14px; height: 14px; }
  .share { opacity: .6; }
  .header { display: flex; align-items: center; min-height: 44px; padding: 8px; box-sizing: border-box; }
  .back { display: grid; place-items: center; width: 28px; height: 28px; padding: 6px; border: 0; border-radius: 16px; background: none; }
  .back:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .back:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  h1 { flex: 1; margin: 0 28px 0 0; font-size: inherit; font-weight: 600; line-height: 18px; text-align: center; }
  .sep.first { padding-top: 0; }
  /* #appMenu-fxa-separator.proton-zap: Nova's tab accent, violet-30 to orange-30 */
  .sep.zap::before { border-image: linear-gradient(96deg, #b89cff 20.68%, #ff9565 79.34%) 1; }
  u { text-decoration-thickness: 1px; }
  .device { margin: 0 8px 4px; padding: 8px; }
  .device-box {
    display: flex; flex-direction: column; align-items: flex-start; gap: 7.3333px; padding: 11px; border-radius: 12px; line-height: 18px;
    background: light-dark(#e7e1f8, #3e315f); color: light-dark(#271c48, #f5ecff);
  }
</style>
