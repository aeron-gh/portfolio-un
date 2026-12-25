<svelte:options css="injected" />

<script lang="ts">
  // CcTimeEditor: big digits with a button above and below each part (cc-timelike-editor.blp, cc-timelike-entry.c).
  import { tick } from 'svelte';
  import { icon } from '../icons';
  import { realHour, shownHour, step, typeDigit, type Time } from './time-entry';

  let { hour, minute, h24, minutes = 1, onchange }: Time & { h24: boolean; /** How far one step goes. */ minutes?: number; onchange: (hour: number, minute: number) => void } = $props();

  const pm = $derived(hour >= 12);
  const shown = $derived({ hour: shownHour(hour, h24), minute });
  const two = (n: number) => String(n).padStart(2, '0');
  /** The sign ∶ is not in the web font: a blank as wide, and two dots drawn over it. */
  const text = $derived(`${two(shown.hour)} ${two(minute)}`);
  let entry = $state<HTMLInputElement>();

  async function set(t: Time, cursor?: number) {
    onchange(realHour(t.hour, h24, pm), t.minute);
    await tick();
    if (cursor !== undefined) place(cursor);
  }
  /** The cursor never rests on the sign between, nor behind the last digit. */
  function place(at: number) {
    const to = Math.min(4, Math.max(0, at === 2 ? 3 : at));
    entry?.setSelectionRange(to, to);
  }
  function onkeydown(e: KeyboardEvent) {
    const from = entry!.selectionStart ?? 0;
    const at = entry!.selectionEnd ?? 0; // with everything selected, the cursor is behind the last digit
    if (e.key === 'Escape' || ((e.ctrlKey || e.altKey) && !e.key.startsWith('Arrow'))) return;
    if (e.key === 'Tab') {
      if (e.shiftKey ? at < 2 : at > 1) return;
      place(e.shiftKey ? 0 : 3);
    } else if (/^\d$/.test(e.key)) void set(typeDigit(shown, from, Number(e.key), h24), from + 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') void set(step(shown, at > 2 ? 'minute' : 'hour', e.key === 'ArrowUp' ? 1 : -1, h24, minutes), at);
    else if (e.key === 'ArrowLeft') place(at === 3 ? 1 : at - 1);
    else if (e.key === 'ArrowRight') place(at + 1);
    else if (e.key === 'Home') place(0);
    else if (e.key === 'End') place(4);
    e.preventDefault();
    e.stopPropagation();
  }

  /** A held button repeats: after half a second, then 20 times a second. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  function press(e: PointerEvent, part: 'hour' | 'minute', by: 1 | -1) {
    if (e.button !== 0) return;
    const go = () => void set(step(shown, part, by, h24, minutes));
    const again = () => (go(), (timer = setTimeout(again, 50)));
    go();
    timer = setTimeout(again, 500);
  }
  const release = () => clearTimeout(timer);
  $effect(() => release);
</script>

{#snippet button(part: 'hour' | 'minute', by: 1 | -1)}
  <button
    class="adw-button flat circular {part}"
    tabindex="-1"
    aria-label="{by > 0 ? 'Increment' : 'Decrement'} {part === 'hour' ? 'Hour' : 'Minute'}"
    onpointerdown={(e) => press(e, part, by)}
    onpointerup={release}
    onpointerleave={release}
  ><span class="sym" style:--icon={`url(${icon(by > 0 ? 'go-up-symbolic' : 'go-down-symbolic')})`}></span></button>
{/snippet}

<div class="editor">
  {@render button('hour', 1)}{@render button('minute', 1)}
  <span class="dots"></span><!-- under the field, so the selection covers it too -->
  <input bind:this={entry} aria-label="Time" inputmode="numeric" value={text} {onkeydown} onbeforeinput={(e) => e.preventDefault()} onclick={() => place(entry!.selectionStart ?? 0)} onfocus={() => entry!.select()} />
  {#if !h24}<button class="adw-button half" onclick={() => onchange((hour + 12) % 24, minute)}>{pm ? 'PM' : 'AM'}</button>{/if}
  {@render button('hour', -1)}{@render button('minute', -1)}
</div>

<style>
  /* cc-timelike-editor-layout.c: 6px between the parts, each button over the middle of its two digits. */
  .editor { display: grid; grid-template-columns: 84px 84px auto; row-gap: 6px; align-items: center; width: fit-content; margin: 0 auto; }
  .hour { grid-column: 1; justify-self: end; margin-right: 12px; }
  .minute { grid-column: 2; justify-self: start; margin-left: 11px; }
  input {
    grid-area: 2 / 1 / 3 / 3; width: 168px; height: 64px; padding: 0; border: 0; border-radius: 9px; background: color-mix(in srgb, currentColor 10%, transparent); color: inherit;
    font-family: inherit; font-size: 32pt; font-weight: 300; line-height: 64px; font-feature-settings: 'tnum'; text-align: center; outline: 0 solid transparent; outline-offset: 4px;
    transition: outline-color 200ms var(--ease), outline-width 200ms var(--ease), outline-offset 200ms var(--ease);
  }
  input:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .dots { grid-area: 2 / 1 / 3 / 3; place-self: center; display: flex; flex-direction: column; gap: 10px; margin-bottom: 2px; pointer-events: none; }
  .dots::before, .dots::after { content: ''; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
  .half { grid-area: 2 / 3; margin-left: 6px; font-size: 136%; font-weight: 700; } /* .title-3 */
</style>
