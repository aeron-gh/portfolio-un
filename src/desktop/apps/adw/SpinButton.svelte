<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import './adw.css';

  // GtkSpinButton, vertical and wrapping: more above the number, less below it. `row`: AdwSpinRow's, which stops at its ends.
  // `flat`: the usual one, a field with less and more at its end.
  let { value, min, max, text, label, row = false, flat = false, step = 1, page = 10, digits = 0, title, disabled = false, onchange }: {
    value: number;
    min: number;
    max: number;
    /** The number as it is shown. */
    text: string;
    label: string;
    row?: boolean;
    flat?: boolean;
    /** What a press adds. */
    step?: number;
    /** What Page Up and Page Down add. */
    page?: number;
    /** So many of the value's last digits are shown after a point. */
    digits?: number;
    title?: string;
    disabled?: boolean;
    onchange: (value: number) => void;
  } = $props();

  const ends = $derived(row || flat);
  const by = (n: number) => add(n * step);
  const add = (n: number) => onchange(ends ? Math.min(max, Math.max(min, value + n)) : value + n > max ? min : value + n < min ? max : value + n);
  /** What was typed counts once the field is left or Enter is pressed; anything else goes back. */
  function commit(e: Event) {
    const field = e.currentTarget as HTMLInputElement;
    const typed = Number(field.value);
    if (field.value.trim() !== '' && Number.isFinite(typed)) onchange(Math.min(max, Math.max(min, Math.round(typed * 10 ** digits))));
    field.value = text;
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowUp') by(1);
    else if (e.key === 'ArrowDown') by(-1);
    else if (e.key === 'PageUp') onchange(Math.min(max, value + page));
    else if (e.key === 'PageDown') onchange(Math.max(min, value - page));
    else if (e.key === 'Enter') commit(e);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  /** A held button repeats, as GTK's does: after half a second, then 20 times a second. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  function press(e: PointerEvent, n: number) {
    if (e.button !== 0) return;
    by(n);
    const again = () => (by(n), (timer = setTimeout(again, 50)));
    timer = setTimeout(again, 500);
  }
  const release = () => clearTimeout(timer);
  $effect(() => release);
</script>

{#snippet button(n: 1 | -1)}
  <button
    tabindex="-1"
    aria-hidden="true"
    disabled={disabled || (ends && value === (n > 0 ? max : min))}
    onpointerdown={(e) => press(e, n)}
    onpointerup={release}
    onpointerleave={release}
  ><span class="sym" style:--icon={`url(${icon(n > 0 ? 'value-increase-symbolic' : 'value-decrease-symbolic')})`}></span></button>
{/snippet}

<span class="spin" class:row class:flat class:disabled={flat && disabled} {title}>
  {#if !ends}{@render button(1)}{/if}
  <input role="spinbutton" inputmode="numeric" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} value={text} {disabled} onchange={commit} {onkeydown} />
  {@render button(-1)}
  {#if ends}{@render button(1)}{/if}
</span>

<style>
  .spin {
    display: flex; flex-direction: column; width: 40px; border-radius: 9px; background: color-mix(in srgb, currentColor 10%, transparent);
    outline: 0 solid transparent; outline-offset: 4px; transition: outline-color 200ms var(--ease), outline-width 200ms var(--ease), outline-offset 200ms var(--ease);
  }
  .spin:focus-within { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  input { width: 100%; height: 30px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-variant-numeric: tabular-nums; text-align: center; outline: none; }
  button { height: 35px; display: grid; place-items: center; border: solid color-mix(in srgb, currentColor 10%, transparent); border-width: 0 0 1px; border-radius: 9px 9px 0 0; }
  button:last-child { border-width: 1px 0 0; border-radius: 0 0 9px 9px; }
  button:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  button:active { background: color-mix(in srgb, currentColor 16%, transparent); }
  button:disabled { opacity: .3; } /* button.flat:disabled */
  /* row.spin spinbutton: the number at the right, then less and more as round buttons. */
  .row { flex: 1; flex-direction: row; align-items: center; gap: 6px; width: auto; background: none; }
  .row:focus-within { outline: none; }
  .row input { flex: 1; min-width: 0; padding-right: 6px; text-align: right; }
  .row button, .row button:last-child { flex: none; width: 30px; height: 30px; margin: 10px 2px; border: 0; border-radius: 50%; background: color-mix(in srgb, currentColor 10%, transparent); }
  .row button:hover { background: color-mix(in srgb, currentColor 15%, transparent); }
  .row button:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .row button:disabled { opacity: .5; }
  /* spinbutton:not(.vertical): 34px like an entry, a line before each button. */
  .flat { flex: 1; flex-direction: row; width: auto; min-width: 0; height: 34px; overflow: hidden; }
  .flat input { flex: 1; min-width: 0; height: 34px; padding: 0 6px; text-align: left; font-variant-numeric: normal; }
  .flat button, .flat button:last-child { flex: none; width: 33px; height: 34px; border-width: 0 0 0 1px; border-radius: 0; }
  .flat.disabled { filter: opacity(50%); }
  :global([aria-disabled='true']) > .row button { opacity: 1; } /* the row is pale already */
</style>
