<svelte:options css="injected" />

<script lang="ts">
  import { icon } from '../icons';
  import './adw.css';

  // GtkSpinButton, vertical and wrapping: more above the number, less below it.
  let { value, min, max, text, label, disabled = false, onchange }: {
    value: number;
    min: number;
    max: number;
    /** The number as it is shown. */
    text: string;
    label: string;
    disabled?: boolean;
    onchange: (value: number) => void;
  } = $props();

  const by = (n: number) => onchange(value + n > max ? min : value + n < min ? max : value + n);
  /** What was typed counts once the field is left or Enter is pressed; anything else goes back. */
  function commit(e: Event) {
    const field = e.currentTarget as HTMLInputElement;
    const typed = Number(field.value);
    if (field.value.trim() !== '' && Number.isFinite(typed)) onchange(Math.min(max, Math.max(min, Math.round(typed))));
    field.value = text;
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowUp') by(1);
    else if (e.key === 'ArrowDown') by(-1);
    else if (e.key === 'PageUp') onchange(Math.min(max, value + 10));
    else if (e.key === 'PageDown') onchange(Math.max(min, value - 10));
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
    {disabled}
    onpointerdown={(e) => press(e, n)}
    onpointerup={release}
    onpointerleave={release}
  ><span class="sym" style:--icon={`url(${icon(n > 0 ? 'value-increase-symbolic' : 'value-decrease-symbolic')})`}></span></button>
{/snippet}

<span class="spin">
  {@render button(1)}
  <input role="spinbutton" inputmode="numeric" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} value={text} {disabled} onchange={commit} {onkeydown} />
  {@render button(-1)}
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
</style>
