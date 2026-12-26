<svelte:options css="injected" />

<script lang="ts">
  // The Test Speakers dialog: cc-output-test-window.blp, cc-output-test-wheel.c, output-test-wheel.css.
  import { SvelteSet } from 'svelte/reactivity';
  import Dialog from '../adw/Dialog.svelte';
  import left from './art/audio-speaker-left.svg?url';
  import right from './art/audio-speaker-right.svg?url';
  import { play } from '../../system/play';
  import leftSound from './sounds/audio-channel-front-left.oga?url';
  import rightSound from './sounds/audio-channel-front-right.oga?url';

  let { onclose }: { onclose: () => void } = $props();
  const SPEAKERS = [
    { name: 'Front Left', icon: left, sound: leftSound, pan: -1, x: 1 - Math.SQRT1_2 },
    { name: 'Front Right', icon: right, sound: rightSound, pan: 1, x: 1 + Math.SQRT1_2 },
  ];
  const playing = new SvelteSet<string>();
  async function test(s: (typeof SPEAKERS)[number]) {
    playing.add(s.name);
    await play(s.sound, s.pan);
    playing.delete(s.name);
  }
</script>

<Dialog title="Test Speakers" width={360} {onclose}>
  <div class="wheel">
    <span class="label">Select a Speaker</span>
    {#each SPEAKERS as s (s.name)}
      <span class="bin" style:left="{s.x * 50}%" style:top="{(1 - Math.SQRT1_2) * 50}%">
        <button class="adw-button circular" data-first={s.pan < 0 ? '' : undefined} class:playing={playing.has(s.name)} aria-label={s.name} onclick={() => test(s)}><img src={s.icon} alt="" width="16" height="16" draggable="false" /></button>
      </span>
    {/each}
  </div>
</Dialog>

<style>
  .wheel { position: relative; display: grid; place-items: center; width: 280px; height: 280px; margin: 40px; border-radius: 50%; background: color-mix(in srgb, currentColor 8%, transparent); }
  .label { font-weight: bold; }
  .bin { position: absolute; translate: -50% -50%; padding: 2px; border-radius: 99px; background: var(--win-bg); }
  .bin button { padding: 5px; box-sizing: content-box; } /* wheel button, over .circular's 34px */
  .bin .playing { background: var(--accent); color: #fff; }
</style>
