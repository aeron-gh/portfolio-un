<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts">
  // The windows of the selected app, under its entry in the list (ThumbnailSwitcher).
  import { untrack } from 'svelte';
  import { quadOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import { wm } from '../wm/wm.svelte';
  import { pictureHeight, windowsAt } from './switcher-list';
  import { commitSwitch, select, switcher } from './switcher.svelte';
  import SwitcherList, { type SwitcherItem } from './SwitcherList.svelte';
  import WindowPicture from './WindowPicture.svelte';

  let { duration }: { duration: number } = $props();

  const index = untrack(() => switcher.index); // while it fades out, another app is selected
  const wins = $derived((switcher.items[index]?.wins ?? []).flatMap((id) => wm.wins.find((w) => w.id === id) ?? []));
  const items: SwitcherItem[] = $derived(wins.map((w) => ({ id: w.id, label: w.title })));
  const win = $derived(switcher.index === index ? switcher.win : -1);
  let x = $state(0);
  let y = $state(0);
  let height = $state(256);

  function place(box: HTMLElement) {
    const popup = box.parentElement!;
    const list = popup.querySelector('.switcher-list')!;
    const app = list.querySelectorAll('.item-box')[index].getBoundingClientRect();
    x = windowsAt(app.left + app.width / 2, wins.length, popup.clientWidth);
    y = list.getBoundingClientRect().bottom + 24; // .switcher-popup's spacing
    height = pictureHeight(popup.clientHeight - y);
  }

  function pick(id: string) {
    select(index, wins.findIndex((w) => w.id === id));
    commitSwitch();
  }
</script>

<div class="app-windows" style="left: {x}px; top: {y}px" {@attach place} transition:fade={{ duration, easing: quadOut }}>
  <SwitcherList {items} selected={win} onpick={pick} onhover={(i) => i !== win && select(index, i)} width={272} second>
    {#snippet picture({ id, label })}
      {@const shown = wins.find((w) => w.id === id)}
      <span class="thumbnail-box">
        <span class="thumbnail" style:height="{height}px">{#if shown}<WindowPicture win={shown} size={256} />{/if}</span>
        <span class="name">{label}</span>
      </span>
    {/snippet}
  </SwitcherList>
</div>

<style>
  .app-windows { position: absolute; max-width: 100%; }
  .thumbnail-box { display: grid; gap: 6px; padding: 2px; width: 260px; }
  .thumbnail { display: grid; grid-template-rows: 100%; place-items: center; }
  .name { position: relative; left: -.25px; line-height: 18px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
