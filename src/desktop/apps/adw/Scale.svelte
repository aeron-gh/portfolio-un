<svelte:options css="injected" />

<script lang="ts">
  import './adw.css';

  // GtkScale, horizontal. With marks under it the slider is a drop that points at them.
  let { value, min = 0, max = 1, step, page, label, text, marks = [], markText, origin = true, inverted = false, trough, disabled = false, onchange }: {
    value: number;
    min?: number;
    max?: number;
    step: number;
    page: number;
    label: string;
    /** What a screen reader says for the value. */
    text?: string;
    marks?: number[];
    /** The text under each mark: the same for all, or one for each. */
    markText?: string | string[];
    /** has-origin: the part before the slider is filled. */
    origin?: boolean;
    inverted?: boolean;
    /** The trough's own background, 2px thicker each side. */
    trough?: string;
    disabled?: boolean;
    onchange: (value: number) => void;
  } = $props();

  let bar = $state<HTMLElement>();
  const widths: number[] = $state([]);
  const at = (v: number) => {
    const part = Math.min(1, Math.max(0, (v - min) / (max - min)));
    return inverted ? 1 - part : part;
  };
  const set = (v: number) => onchange(Math.min(max, Math.max(min, v)));

  // Pressing the trough moves the slider there; pressing the slider keeps the pointer where it is on it.
  let grip = 0;
  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0 || disabled) return;
    const box = bar!.getBoundingClientRect();
    const off = e.clientX - (box.left + 2 + at(value) * (box.width - 4));
    grip = Math.abs(off) <= 10 ? off : 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    if (!grip) onpointermove(e);
  }
  function onpointermove(e: PointerEvent) {
    if (!(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
    const box = bar!.getBoundingClientRect(); // the slider takes 4px of the trough, its negative margins the rest
    const part = Math.min(1, Math.max(0, (e.clientX - grip - box.left - 2) / (box.width - 4)));
    set(min + (inverted ? 1 - part : part) * (max - min));
  }

  /** apply_marks: a step never jumps over a mark. */
  function by(delta: number) {
    const to = value + delta;
    set(marks.find((m) => (value < m && m < to) || (value > m && m > to)) ?? to);
  }
  function onkeydown(e: KeyboardEvent) {
    const right = inverted ? -1 : 1;
    const amount = e.ctrlKey ? page : step;
    if (e.key === 'ArrowRight' || e.key === '+') by(right * amount);
    else if (e.key === 'ArrowLeft' || e.key === '-') by(-right * amount);
    else if (e.key === 'ArrowUp') by(amount);
    else if (e.key === 'ArrowDown') by(-amount);
    else if (e.key === 'PageUp') by(page);
    else if (e.key === 'PageDown') by(-page);
    else if (e.key === 'Home') set(min);
    else if (e.key === 'End') set(max);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<div
  class="scale"
  class:marked={marks.length}
  class:thick={trough}
  role="slider"
  tabindex={disabled ? -1 : 0}
  aria-label={label}
  aria-disabled={disabled}
  aria-valuemin={min}
  aria-valuemax={max}
  aria-valuenow={value}
  aria-valuetext={text}
  data-takes-focus
  {onpointerdown}
  {onpointermove}
  {onkeydown}
>
  <div class="trough" bind:this={bar} style:--v={at(value)} style:background={trough}>
    {#if origin}<span class="highlight"></span>{/if}
    <span class="slider"></span>
  </div>
  {#if marks.length}
    <div class="marks" class:named={markText}>{#each marks as m, i (m)}{@const words = typeof markText === 'string' ? markText : markText?.[i]}<span style:--v={at(m)} class:even={words && widths[i] % 2 === 0}>{#if words}<b bind:offsetWidth={widths[i]}>{words}</b>{/if}</span>{/each}</div>
  {/if}
</div>

<style>
  /* scale (libadwaita 1.9): 12px around a 4px trough, and a 20px slider that counts for 4px of its length. */
  .scale { flex: 1; min-width: 0; padding: 15px 12px; outline: none; touch-action: none; }
  .marked { padding: 12px 12px 0; }
  .trough { position: relative; z-index: 1; /* the slider covers its mark */ height: 4px; border-radius: 99px; background: color-mix(in srgb, currentColor 15%, transparent); transition: background 200ms var(--ease); }
  .thick .trough { height: 8px; }
  .scale:hover .trough { background: color-mix(in srgb, currentColor 20%, transparent); }
  .highlight { position: absolute; inset: 0 auto 0 0; width: calc((100% - 4px) * var(--v) + 2px); border-radius: 99px; background: var(--accent); }
  .scale:hover .highlight { background-image: linear-gradient(rgb(255 255 255 / 10%), rgb(255 255 255 / 10%)); }
  .slider {
    position: absolute; top: calc(50% - 10px); left: calc(round(down, (100% - 4px) * var(--v), 1px) - 8px); width: 20px; height: 20px; border-radius: 50%;
    background: color-mix(in srgb, white 80%, var(--view-bg)); box-shadow: 0 0 0 1px rgb(0 0 6 / 10%), 0 2px 4px rgb(0 0 6 / 20%);
    outline: 0 solid transparent; outline-offset: 6px; transition: outline-color 200ms var(--ease), outline-width 200ms var(--ease), outline-offset 200ms var(--ease);
  }
  .scale:hover .slider { background: white; }
  .marked .slider { border-bottom-right-radius: 0; rotate: 45deg; box-shadow: 0 0 0 1px rgb(0 0 6 / 10%), 1px 1px 4px rgb(0 0 6 / 20%); }
  :global(:root[data-focus-ring]) .scale:focus .slider { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 0; }
  .scale[aria-disabled='true'] .slider { box-shadow: 0 0 0 1px rgb(0 0 6 / 10%); }
  .scale[aria-disabled='true'] .marks b { opacity: .5; } /* a label that is off in a scale that is off */
  .marks { position: relative; height: 6px; margin-top: 6px; color: color-mix(in srgb, currentColor 55%, transparent); }
  .marks.named { height: 24px; }
  .marks b { position: absolute; top: 6px; left: .5px; translate: -50%; font-weight: normal; line-height: 18px; }
  .marks span { position: absolute; left: calc(round(down, (100% - 4px) * var(--v), 1px) + 2px); width: 1px; height: 6px; background: currentColor; }
  .marks .even { translate: -1px; } /* the middle of an even width is the pixel before it */
</style>
