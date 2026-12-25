<script lang="ts">
  import { quadOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import SwitcherList from './SwitcherList.svelte';
  import { commitSwitch, endSwitch, stepSwitch, switcher } from './switcher.svelte';

  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 100; // POPUP_FADE_OUT_TIME

  function pick(id: string) {
    switcher.index = switcher.items.findIndex((i) => i.id === id);
    commitSwitch();
  }
</script>

<div
  class="switcher-popup"
  role="presentation"
  out:fade={{ duration, easing: quadOut }}
  onpointerdown={(e) => e.target === e.currentTarget && endSwitch()}
  onwheel={(e) => stepSwitch(e.deltaY > 0 ? 1 : -1)}
>
  <SwitcherList items={switcher.items} selected={switcher.index} onpick={pick} onhover={(i) => (switcher.index = i)} size={switcher.items[0].symbol ? 96 : 64} />
</div>

<style>
  .switcher-popup { position: fixed; inset: 0; z-index: 400; display: grid; place-items: center; padding: 24px; }
</style>
