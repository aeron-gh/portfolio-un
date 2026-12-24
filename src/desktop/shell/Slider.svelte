<script lang="ts">
  // GNOME's slider (slider.js, barLevel.js): 4px track, accent fill, 16px round handle; ← and → move 10%, the wheel 2%.
  // Over a value of 1 it is in overdrive: a mark at 1, which the handle snaps to, and another colour after it.
  let { value, max = 1, label, onchange }: { value: number; max?: number; label: string; onchange: (value: number) => void } = $props();

  const HANDLE = 16;
  let bar = $state<HTMLElement>();
  let unsnapped: number | null = null; // small steps would never leave the mark
  function set(v: number) {
    unsnapped = Math.min(max, Math.max(0, v));
    onchange(max > 1 && Math.abs(unsnapped - 1) < 0.04 ? 1 : unsnapped);
  }
  const step = (by: number) => set((max > 1 && unsnapped !== null && Math.abs(unsnapped - value) < 0.04 ? unsnapped : value) + by);

  function fromPointer(e: PointerEvent) {
    const r = bar!.getBoundingClientRect();
    set(((e.clientX - r.left - HANDLE / 2) / (r.width - HANDLE)) * max); // the handle's centre stays on the track
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    fromPointer(e);
  }
  function move(e: PointerEvent) {
    if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromPointer(e);
  }
  function key(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 0.1 : -0.1);
  }
</script>

<div
  class="slider-bin"
  role="slider"
  tabindex="0"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={Math.round(max * 100)}
  aria-valuenow={Math.round(value * 100)}
  onpointerdown={down}
  onpointermove={move}
  onkeydown={key}
  onwheel={(e) => step(e.deltaY < 0 ? 0.02 : -0.02)}
>
  <div class="bar" bind:this={bar} style:--v={value / max} style:--one={1 / max} class:over={value > 1}><span class="fill"></span>{#if max > 1}<span class="mark"></span>{/if}<span class="handle"></span></div>
</div>

<style>
  /* .quick-slider .slider-bin and .slider in the compiled Yaru shell CSS. */
  .slider-bin { flex: 1; min-width: 0; padding: 6px; border-radius: 999px; outline: none; touch-action: none; }
  .slider-bin:focus-visible { box-shadow: inset 0 0 0 2px var(--focus-ring); }
  .bar { position: relative; height: 16px; container-type: inline-size; }
  .bar::before, .fill { content: ''; position: absolute; top: 6px; height: 4px; border-radius: 2px; }
  .bar::before { left: 0; right: 0; background: var(--slider-track); }
  .fill { left: 0; width: calc(8px + (100% - 16px) * var(--v)); background: var(--accent); }
  /* -barlevel-overdrive-color, and its 1px separator. */
  .bar { --overdrive: #c51329; }
  :global(:root[data-style='dark']) .bar { --overdrive: #fe9d96; }
  .over .fill { background: linear-gradient(to right, var(--accent) calc(8px + (100cqw - 16px) * var(--one)), var(--overdrive) 0); }
  .mark { position: absolute; top: 6px; left: calc(7.5px + (100% - 16px) * var(--one)); width: 1px; height: 4px; background: currentColor; }
  .over .mark { background: var(--slider-track); }
  .handle { position: absolute; top: 0; left: calc((100% - 16px) * var(--v)); width: 16px; height: 16px; border-radius: 50%; background: var(--slider-handle); }
  .slider-bin:hover .handle { background: var(--slider-handle-hover); }
</style>
