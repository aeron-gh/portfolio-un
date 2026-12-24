<svelte:options css="injected" />

<script lang="ts" module>
  let last = 'click'; // hide-on-close: the window keeps its page while the desktop runs
</script>

<script lang="ts">
  // The Test Mouse & Touchpad window: cc-mouse-test.blp and .c.
  import { onDestroy } from 'svelte';
  import { layers } from '../../system/layers.svelte';
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { icon } from '../icons';
  import { keepFocus } from '../adw/keep-focus';
  import ViewSwitcher, { type View } from '../adw/ViewSwitcher.svelte';
  import type { AppProps } from '../registry';
  import picture from './art/scroll-test.svg?url';
  import check from './icons/check-plain-symbolic.svg?url';
  import clickIcon from './icons/mouse-test-click-symbolic.svg?url';
  import scrollIcon from './icons/mouse-test-scroll-symbolic.svg?url';

  let { winId }: AppProps = $props();

  const VIEWS: View[] = [{ id: 'click', title: 'Clicking', icon: clickIcon }, { id: 'scroll', title: 'Scrolling', icon: scrollIcon }];
  const KINDS = ['Primary Click', 'Secondary Click', 'Double Click'];
  const SHOWN = 800; // double-click, twice
  let view = $state(last);
  let natural = $state(0);
  let lit = $state(-1);
  let timer: ReturnType<typeof setTimeout>;

  function press(e: MouseEvent) {
    clearTimeout(timer);
    lit = e.button === 2 ? 1 : e.button === 0 ? ({ 1: 0, 2: 2 }[e.detail] ?? -1) : -1;
    timer = setTimeout(() => (lit = -1), SHOWN);
  }
  onDestroy(() => {
    clearTimeout(timer);
    last = view;
  });

  // The page that hides takes the focus with it, and the window needs it for its keys.
  let root = $state<HTMLElement>();
  $effect(() => {
    void view;
    if (!root!.contains(document.activeElement)) root!.focus({ preventScroll: true });
  });

  let scroller = $state<HTMLElement>();
  let [atTop, atEnd] = $state([true, false]);
  function onscroll() {
    const { scrollTop, scrollHeight, clientHeight } = scroller!;
    [atTop, atEnd] = [scrollTop <= 0, scrollTop + clientHeight >= scrollHeight - 1];
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="test" tabindex="-1" bind:this={root} onkeydown={(e) => e.key === 'Escape' && !layers.open && close(winId)} onmousedown={keepFocus}>
  <HeaderBar flat {natural}>
    {#snippet title()}<div class="tabs"><div bind:offsetWidth={natural}><ViewSwitcher views={VIEWS} bind:selected={view} /></div></div>{/snippet}
  </HeaderBar>
  <div class="click" hidden={view !== 'click'}>
    <button class="adw-button here" onmousedown={press}>Click Here</button>
    <ul>
      {#each KINDS as kind, i (kind)}<li><span class="emblem" class:success={lit === i}><span class="sym" style:--icon={`url(${check})`}></span></span>{kind}</li>{/each}
    </ul>
  </div>
  <div class="scroll" hidden={view !== 'scroll'}>
    <div class="scroller" bind:this={scroller} {onscroll}><img src={picture} alt="" draggable="false" /></div>
    {#if !atTop}<span class="arrow top"><span class="sym" style:--icon={`url(${icon('go-up-symbolic')})`}></span></span>{/if}
    {#if !atEnd}<span class="arrow bottom"><span class="sym" style:--icon={`url(${icon('go-down-symbolic')})`}></span></span>{/if}
  </div>
</div>

<style>
  .test { outline: none; flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .tabs { display: flex; overflow: hidden; }
  .tabs > div { flex: none; }
  .click { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 32px; min-height: 0; margin: 32px 0; }
  .click[hidden], .scroll[hidden] { display: none; }
  .here { flex: none; width: 256px; height: 256px; margin: auto 0; border-radius: 9999px; font-size: 1.81em; font-weight: 800; } /* .title-1 */
  ul { display: grid; gap: 10px; margin: auto 0; padding: 0; list-style: none; font-size: 1.18em; font-weight: bold; } /* .title-4 */
  li { display: flex; align-items: center; gap: 10px; }
  .emblem { flex: none; display: flex; padding: 10px; border-radius: 9999px; background: color-mix(in srgb, currentColor 20%, transparent); color: color-mix(in srgb, currentColor 50%, transparent); }
  .success { background: var(--adw-success-bg); color: white; }
  .scroll { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; overflow: hidden auto; scrollbar-width: none; background: #26a269; }
  img { display: block; margin: 0 auto; }
  .arrow { position: absolute; left: 0; right: 0; display: grid; justify-items: center; color: white; pointer-events: none; }
  .arrow .sym { width: 64px; height: 64px; }
  .top { top: 0; padding-bottom: 2em; background: linear-gradient(to top, transparent, rgb(0 0 0 / .5)); }
  .bottom { bottom: 0; padding-top: 2em; background: linear-gradient(to bottom, transparent, rgb(0 0 0 / .5)); }
</style>
