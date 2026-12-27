<script lang="ts" module>
  export type Response = { id: string; label: string; appearance?: 'suggested' | 'destructive' };
  let count = 0;
</script>

<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import { trapFocus } from '../../shell/focus-trap';
  import { openLayer } from '../../system/layers.svelte';
  import { closesFirst } from '../../wm/window-context';
  import './adw.css';
  import { focusBack, sheet as motion } from './sheet';

  // AdwAlertDialog (libadwaita 1.9): a sheet centred over its own window, which it dims. Esc gives `close`.
  let { heading, body, responses, close = 'cancel', windowed = false, wide = false, onresponse, children }: {
    heading: string;
    body: string;
    responses: Response[];
    close?: string;
    /** Presented with no parent: a window of its own (adw-dialog.c present_as_window). */
    windowed?: boolean;
    /** prefer-wide-layout: the buttons stay in a row up to 600px. */
    wide?: boolean;
    onresponse: (id: string) => void;
    children?: Snippet;
  } = $props();

  const id = `alert-${++count}`;
  const layer = openLayer();
  // svelte-ignore state_referenced_locally
  const answered = windowed ? null : closesFirst(() => respond(close));
  /** The answer may close the window, so this dialog must not hold it any more. */
  const respond = (id: string) => (answered?.(), onresponse(id));
  // svelte-ignore state_referenced_locally
  const leave = windowed ? () => {} : focusBack(); // a window's focus goes where the window manager says
  let sheet = $state<HTMLElement>();
  // allocate_heading: a .title-2 heading that does not fit on one line gives way to a wrapping .title-4 one.
  let headingEl = $state<HTMLElement>();
  let small = $state(false);
  let few = $state(false);
  let row = $state(0); // the width the buttons take side by side
  // adw_alert_dialog_measure: buttons that need more than 300px are stacked, the last on top.
  const stacked = $derived(row > 300 && !wide && responses.length > 1);
  $effect(() => {
    void heading;
    small = false;
    void tick().then(() => headingEl && (small = headingEl.scrollWidth > headingEl.clientWidth));
  });

  onMount(() => {
    row = sheet!.offsetWidth; // the text does not count yet
    few = row <= 300;
    sheet?.querySelector<HTMLElement>('input, button')?.focus(); // GTK focuses a new dialog's first focusable widget
    return () => {
      layer.close();
      leave(); // gone at once, with its page
    };
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !layer.top()) return;
    e.preventDefault();
    e.stopPropagation();
    respond(close);
  }
</script>

<div class="dialog-host" class:windowed>
  <div class="dimming" hidden={windowed} in:motion={{ dim: true, still: windowed, floating: true }} out:motion={{ dim: true, still: windowed, floating: true }}></div>
  <div bind:this={sheet} in:motion={{ still: windowed, floating: true }} out:motion={{ still: windowed, floating: true, leave }} class="sheet" class:stacked style:--row="{row}px" role="alertdialog" aria-modal="true" aria-labelledby="{id}-heading" aria-describedby="{id}-body" use:trapFocus {onkeydown}>
    <div class="message-area" class:few>
      <h2 id="{id}-heading" class="heading" class:small bind:this={headingEl}>{heading}</h2>
      <p id="{id}-body" class="body">{body}</p>
      {#if children}<div class="child">{@render children()}</div>{/if}
    </div>
    <div class="response-area">
      {#each responses as r (r.id)}<button class={r.appearance} onclick={() => respond(r.id)}>{r.label}</button>{/each}
    </div>
  </div>
</div>

<style>
  /* dialog-host, floating-sheet > dimming / sheet, dialog.alert .message-area / .response-area (libadwaita 1.9). */
  .dialog-host { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; container-type: size; }
  .dimming { position: absolute; inset: 0; background: rgb(from var(--adw-shade) r g b / calc(alpha * 2)); }
  .sheet {
    position: relative; width: fit-content; min-width: 300px; max-width: min(600px, var(--sheet-max-width));
    border-radius: 18px; background: var(--adw-dialog-bg); color: var(--adw-dialog-fg);
    box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%);
  }
  /* window.dialog-window.alert: the sheet is the whole window; the window draws the frame and its shadow. */
  .windowed { position: static; display: block; container-type: normal; }
  .windowed .sheet { box-shadow: none; }
  /* width 0 + min-width 100%: the text does not widen the dialog, it wraps to the width the buttons set. */
  .message-area { width: 0; min-width: 100%; display: flex; flex-direction: column; gap: 10px; padding: 32px 24px 9px; text-align: center; }
  .few { width: auto; max-width: 372px; } /* a short row lets the text widen it */
  .stacked { max-width: min(372px, var(--row), var(--sheet-max-width)); }
  .stacked .message-area { width: auto; }
  .stacked .message-area > :not(.heading) { width: 0; min-width: 100%; } /* only the heading widens it */
  .stacked .response-area { display: flex; flex-direction: column-reverse; }
  .heading { margin: 0; font-size: 136%; font-weight: 800; white-space: nowrap; overflow: hidden; }
  .heading.small { font-size: 118%; font-weight: 700; white-space: normal; overflow-wrap: anywhere; }
  .body { margin: 0; line-height: 140%; overflow-wrap: anywhere; } /* .body */
  .child { margin-top: 8px; text-align: start; }
  .response-area { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 12px; padding: 12px 24px 24px; }
  /* GTK's min-width/min-height size the content, inside the padding: 60px + 2 × 20px = 100px here (border-box). */
  button {
    min-height: 44px; min-width: 100px; padding: 10px 20px; border-radius: 12px; font-weight: bold;
    background-color: color-mix(in srgb, currentColor 10%, transparent);
    outline: 0 solid transparent; outline-offset: 4px;
    transition: background 200ms var(--ease), outline-color 200ms var(--ease), outline-width 200ms var(--ease), outline-offset 200ms var(--ease);
  }
  button:hover { background-color: color-mix(in srgb, currentColor 15%, transparent); }
  button:active { background-color: color-mix(in srgb, currentColor 30%, transparent); }
  :global(:root[data-focus-ring]) button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .destructive { color: var(--adw-destructive); background-color: color-mix(in srgb, currentColor 15%, transparent); }
  .destructive:hover { background-color: color-mix(in srgb, currentColor 20%, transparent); }
  .destructive:active { background-color: color-mix(in srgb, currentColor 35%, transparent); }
  .suggested { color: #fff; background-color: var(--accent); }
  .suggested:hover { background-color: var(--accent); background-image: linear-gradient(rgb(255 255 255 / 10%), rgb(255 255 255 / 10%)); }
  .suggested:active { background-color: var(--accent); background-image: linear-gradient(rgb(0 0 6 / 20%), rgb(0 0 6 / 20%)); }
  :global(:root[data-focus-ring]) .suggested:focus { outline-offset: 1px; }
</style>
