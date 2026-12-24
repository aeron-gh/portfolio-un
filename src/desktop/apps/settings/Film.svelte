<svelte:options css="injected" />

<script lang="ts">
  // CcMaskPaintable over a film: white on black, and the lighter a point, the more of the accent it gets.
  import { settings } from '../../system/settings.svelte';
  import { FILL } from './Illustration.svelte';

  let { src }: { src: string } = $props();
  const id = $props.id();

  /** It plays over and over while the pointer is on the button it belongs to, and stops where it is. */
  function hover(film: HTMLVideoElement) {
    const row = film.closest('button')!;
    const play = () => {
      film.loop = true;
      void film.play().catch(() => {}); // the pointer left before the film was here
    };
    const pause = () => {
      film.loop = false;
      film.pause();
    };
    row.addEventListener('pointerenter', play);
    row.addEventListener('pointerleave', pause);
    return {
      destroy() {
        row.removeEventListener('pointerenter', play);
        row.removeEventListener('pointerleave', pause);
      },
    };
  }
</script>

<!-- GSK_MASK_MODE_LUMINANCE -->
<svg width="0" height="0" aria-hidden="true">
  <filter {id} x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feColorMatrix type="luminanceToAlpha" result="light" />
    <feFlood flood-color={FILL[settings.accent]} />
    <feComposite operator="in" in2="light" />
  </filter>
</svg>
<video {src} muted playsinline preload="auto" style:filter="url(#{id})" use:hover></video>

<style>
  svg { position: absolute; }
  video { display: block; height: 128px; max-width: 100%; pointer-events: none; }
  :global(button:disabled) video { opacity: .5; }
</style>
