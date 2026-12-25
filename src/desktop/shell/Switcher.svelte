<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // Alt+Tab, Super+Tab, Alt+`, Super+Space (altTab.js) and the tiling list (tilingPopup.js), once shown.
  import { onMount, untrack } from 'svelte';
  import { quadOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import { icon } from '../icons';
  import { appById, type AppId } from '../apps/registry';
  import { appWindows } from '../wm/windows';
  import { close, tiling, wm } from '../wm/wm.svelte';
  import AppWindows from './AppWindows.svelte';
  import SwitcherList from './SwitcherList.svelte';
  import { iconSize, TILING_SIZES } from './switcher-list';
  import { commitSwitch, endSwitch, listKeys, select, stepSwitch, switcher } from './switcher.svelte';
  import WindowPicture from './WindowPicture.svelte';

  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 100; // POPUP_FADE_OUT_TIME
  const item = $derived(switcher.items[switcher.index]);
  const free = $derived(tiling.popup?.free);
  /** A new one for each opening, so a list that fades out is never used again. */
  const shown = $derived(switcher.visible ? [{ popup: tiling.popup }] : []);
  let screen = $state(innerWidth);
  let popup: HTMLElement;

  function pick(id: string) {
    const i = switcher.items.findIndex((s) => s.id === id);
    if (i !== switcher.index || switcher.win < 0) select(i); // a click on the selected app takes the selected window
    commitSwitch();
  }

  // While an app's windows show, another app must be pointed at for 200ms, so the way down to them stays free.
  let waiting = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function hover(i: number) {
    if (i === switcher.index || i === waiting) return;
    clearTimeout(timer);
    waiting = -1;
    if (!switcher.below) return select(i);
    waiting = i;
    timer = setTimeout(() => {
      waiting = -1;
      if (popup.querySelectorAll('.item-box')[i]?.matches(':hover')) select(i);
    }, 200); // APP_ICON_HOVER_TIMEOUT
  }

  /** AppSwitcherPopup._scrollHandler: the wheel goes through the windows of each app. */
  function wheel(dir: 1 | -1) {
    const n = item.wins?.length ?? 0;
    const to = switcher.win >= 0 ? switcher.win + dir : dir > 0 ? 0 : n - 1;
    if (n > 1 && to >= 0 && to < n) select(switcher.index, to);
    else stepSwitch(dir, false);
  }

  /** In the tiling list, the middle and the right button pick the selected window from anywhere. */
  function press(e: PointerEvent) {
    if (free && e.button === 1) commitSwitch();
    else if (e.target === e.currentTarget && !(free && e.button)) endSwitch();
  }
  function menu(e: MouseEvent) {
    e.preventDefault();
    if (free) commitSwitch();
  }

  onMount(() => {
    listKeys.press = (e) => {
      const key = e.key.toLowerCase();
      const { index, win } = switcher;
      const closes = key === 'w' || key === 'f4';
      if (item.symbol) return;
      if (!item.wins) return closes && close(item.id);
      if (switcher.kind === 'tile') {
        if ('ah'.includes(key)) stepSwitch(-1);
        else if ('dl'.includes(key)) stepSwitch(1);
        else if (['arrowup', 'arrowdown', 'w', 'k', 's', 'j'].includes(key)) select(index, win < 0 ? 0 : -1, false);
        return;
      }
      if (key === 'q') for (const w of appWindows(wm, item.id as AppId)) close(w.id);
      else if (win < 0) return key === 'arrowdown' && select(index, 0);
      else if (key === 'arrowup') select(index, -1, false);
      else if (closes) close(item.wins[win]);
    };
    return () => {
      delete listKeys.press;
      clearTimeout(timer);
    };
  });

  // A closed window leaves the list, and the entry after it is selected (_itemRemovedHandler).
  $effect(() => {
    const open = new Set(wm.wins.map((w) => w.id));
    untrack(() => {
      const { kind, index, win, items } = switcher;
      if (!kind || kind === 'input') return;
      const left = items
        .map((s) => (s.wins ? { ...s, wins: s.wins.filter((id) => open.has(id)) } : s))
        .filter((s) => (s.wins ? s.wins.length : open.has(s.id)));
      if (!left.length) return endSwitch(); // what fades out keeps its last entry
      const before = items.slice(0, index).filter((s) => left.some((l) => l.id === s.id)).length;
      const at = Math.min(before, left.length - 1);
      const same = left[at].id === items[index].id;
      if (same && left.length === items.length && left[at].wins?.length === items[index].wins?.length) return;
      switcher.items = left;
      select(at, same ? Math.min(win, (left[at].wins?.length ?? 0) - 1) : -1);
    });
  });
</script>

{#each shown as run (run)}
<div
  class="switcher-popup"
  style={free && `padding: ${free.y}px 0 0 ${free.x}px; grid-template: ${free.h & ~1}px / ${free.w & ~1}px`}
  role="presentation"
  bind:this={popup}
  bind:clientWidth={screen}
  in:fade|global={{ duration: free ? duration * 2 : 0, easing: quadOut }}
  out:fade={{ duration, easing: quadOut }}
  onpointerdown={press}
  oncontextmenu={menu}
  onwheel={(e) => wheel(e.deltaY > 0 ? 1 : -1)}
>
  {#if item.symbol}
    <SwitcherList items={switcher.items} selected={switcher.index} onpick={pick} onhover={hover} />
  {:else if item.wins}
    <SwitcherList items={switcher.items} selected={switcher.index} onpick={pick} onhover={hover} size={free ? iconSize(switcher.items.length, free.w, TILING_SIZES) : iconSize(switcher.items.length, screen)} outline={switcher.win >= 0} />
    {#if switcher.below}{#key switcher.index}<AppWindows {duration} />{/key}{/if}
  {:else}
    <SwitcherList items={switcher.items} selected={switcher.index} onpick={pick} onhover={hover} width={140} title={item.label}>
      {#snippet picture({ id })}
        {@const win = wm.wins.find((w) => w.id === id)}
        <span class="window-icon">
          {#if win}
            <WindowPicture {win} size={128} />
            <img src={icon(appById(win.app).icon)} alt="" width="48" height="48" draggable="false" />
          {/if}
        </span>
      {/snippet}
    </SwitcherList>
  {/if}
</div>
{/each}

<style>
  .switcher-popup { position: fixed; inset: 0; z-index: 400; display: grid; grid-template-columns: 100%; place-items: center; }
  /* WindowIcon: the window in the middle, its app's icon over the bottom right corner. */
  .window-icon { position: relative; display: grid; place-items: center; width: 128px; height: 128px; }
  .window-icon img { position: absolute; right: 0; bottom: 0; }
</style>
