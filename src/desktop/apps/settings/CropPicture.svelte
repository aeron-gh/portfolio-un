<svelte:options css="injected" />

<script lang="ts">
  // cc_avatar_chooser_crop: a window that cuts a square out of a picture, for the avatar.
  import { close } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import type { AppProps } from '../registry';
  import { drag, firstCrop, fit, zoneAt, type Crop, type Zone } from './crop';

  let { winId, args }: AppProps = $props();
  const { url, onselect } = args as { url: string; onselect: (picture: string) => void };

  const PIXELS = 512; // AVATAR_PIXEL_SIZE
  let picture = $state<HTMLImageElement>();
  let [w, h, roomW, roomH] = $state([0, 0, 0, 0]);
  const pic = $derived({ w, h });
  const ready = $derived(!!(w && h && roomW && roomH));
  const place = $derived(ready ? fit(pic, { w: roomW, h: roomH }) : { scale: 1, x: 0, y: 0, w: 0, h: 0 });
  let moved = $state.raw<Crop>();
  const crop = $derived(moved ?? (ready ? firstCrop(pic, { w: roomW, h: roomH }) : { x: 0, y: 0, size: 0 }));
  /** On the screen, inside the picture. */
  const square = $derived({ x: crop.x * place.scale, y: crop.y * place.scale, size: crop.size * place.scale });

  let zone = $state<Zone>('');
  let held = $state(false);
  let done = { x: 0, y: 0 }; // the part of the drag already used, so that rounding does not add up
  let from = { x: 0, y: 0 };
  const point = (e: PointerEvent) => {
    const box = picture!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    from = point(e);
    zone = zoneAt(square, from.x, from.y);
    [held, done] = [true, { x: 0, y: 0 }];
    moved = crop; // from here on a new window size no longer starts it over
  }
  function onpointermove(e: PointerEvent) {
    const p = point(e);
    if (!held) return void (zone = zoneAt(square, p.x, p.y));
    const { scale } = place;
    const by = { x: Math.trunc((p.x - from.x - done.x) / scale), y: Math.trunc((p.y - from.y - done.y) / scale) };
    moved = drag(crop, zone, pic, scale, { x: Math.trunc(p.x / scale), y: Math.trunc(p.y / scale) }, by);
    done = { x: done.x + by.x * scale, y: done.y + by.y * scale };
  }
  const cursor = $derived(zone && zone !== 'move' ? `${zone}-resize` : zone || 'default');

  function select() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    canvas.getContext('2d')!.drawImage(picture!, crop.x, crop.y, crop.size, crop.size, 0, 0, PIXELS, PIXELS);
    onselect(canvas.toDataURL('image/webp', 0.9));
    close(winId);
  }

  /** The four corners: 15px lines, 4px thick, inside the square. */
  const corners = $derived.by(() => {
    const { x, y, size: s } = square;
    return `M${x + 2} ${y + 17}v-15h15M${x + s - 17} ${y + 2}h15v15M${x + s - 2} ${y + s - 17}v15h-15M${x + 17} ${y + s - 2}h-15v-15`;
  });
  const shade = $derived.by(() => {
    const r = square.size / 2;
    return `M0 0H${place.w}V${place.h}H0ZM${square.x} ${square.y + r}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  });
</script>

{#snippet start()}<button class="adw-button text" onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" disabled={!ready} onclick={select}>Select</button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="crop-picture" onmousedown={keepFocus}>
  <HeaderBar controls={false} {start} {end} />
  <div class="area" style:cursor bind:clientWidth={roomW} bind:clientHeight={roomH} {onpointerdown} {onpointermove} onpointerup={() => (held = false)} onpointercancel={() => (held = false)} onpointerleave={() => held || (zone = '')}>
    <img bind:this={picture} bind:naturalWidth={w} bind:naturalHeight={h} src={url} alt="" draggable="false" style:left="{place.x}px" style:top="{place.y}px" style:width="{place.w}px" style:height="{place.h}px" />
    {#if ready}
      <svg style:left="{place.x}px" style:top="{place.y}px" width={place.w} height={place.h} aria-hidden="true">
        <path d={shade} fill="rgb(0 0 0 / 40%)" fill-rule="evenodd" />
        <path class="corners" d={corners} fill="none" stroke="#fff" stroke-width="4" />
      </svg>
    {/if}
  </div>
</div>

<style>
  .crop-picture { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .area { position: relative; flex: 1; min-height: 48px; overflow: hidden; touch-action: none; }
  img, svg { position: absolute; }
</style>
