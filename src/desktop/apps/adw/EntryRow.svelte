<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { icon } from '../icons';
  import './adw.css';
  import apply from './assets/adw-entry-apply-symbolic.svg?url';
  import edit from './assets/adw-entry-edit-symbolic.svg?url';

  // AdwEntryRow: the title sits where the text would be until the row is focused or has text, then moves above it.
  let { title, value = $bindable(''), look, password = false, joined = false, disabled = false, end, oninput, onactivate, onleave, onapply }: {
    title: string;
    value?: string;
    look?: 'warning' | 'error';
    /** AdwPasswordEntryRow: dots, and a button to show the letters. */
    password?: boolean;
    /** One of the rows of a list, which draws the card. */
    joined?: boolean;
    disabled?: boolean;
    /** More buttons at its end. */
    end?: Snippet;
    oninput?: () => void;
    onactivate?: () => void;
    /** The keyboard goes elsewhere. */
    onleave?: () => void;
    /** show-apply-button: a change counts only once it is applied, with the check mark or Enter. */
    onapply?: (value: string) => void;
  } = $props();
  let focused = $state(false);
  let changed = $state(false);
  let shown = $state(false);

  function accept() {
    changed = false;
    onapply?.(value);
  }
</script>

<label class={['row', joined ? 'adw-row' : 'adw-boxed-list', look]} class:raised={focused || !!value || changed} class:focused aria-disabled={disabled || undefined}>
  <span class="field">
    <span class="title">{title}</span>
    <!-- dots by style: a password field would have the browser offer to save it -->
    <input
      class:dots={password && !shown && value !== ''}
      type="text"
      bind:value
      aria-label={title}
      aria-invalid={look === 'error' || undefined}
      autocomplete="off"
      spellcheck="false"
      {disabled}
      oninput={() => {
        changed = !!onapply;
        oninput?.();
      }}
      onfocus={() => (focused = true)}
      onblur={() => {
        focused = false;
        onleave?.();
      }}
      onkeydown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (changed) accept();
          else onactivate?.();
        }
      }}
    />
  </span>
  {#if changed}
    <button class="adw-button suggested circular" aria-label="Apply" title="Apply" onclick={accept}><span class="sym" style:--icon={`url(${apply})`}></span></button>
  {:else if !focused}
    <span class="pencil"><span class="sym" style:--icon={`url(${edit})`}></span></span>
  {/if}
  {#if password}
    <button class="adw-button flat image" aria-label={shown ? 'Hide Password' : 'Show Password'} title={shown ? 'Hide Password' : 'Show Password'} {disabled} onclick={() => (shown = !shown)}>
      <span class="sym" style:--icon={`url(${icon(shown ? 'view-conceal-symbolic' : 'view-reveal-symbolic')})`}></span>
    </button>
  {/if}
  {@render end?.()}
</label>

<style>
  /* row.entry in a boxed list: 54px high as measured, its title in the .subtitle style once it has moved up. */
  /* list > row 2px, header 6px, editable area 6px: the text starts 14px in. */
  .row { display: flex; align-items: center; gap: 6px; min-height: 54px; padding: 0 14px; cursor: text; }
  .adw-row:not(:last-child) { min-height: 55px; }
  .row.focused { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
  .field { position: relative; flex: 1; align-self: stretch; min-width: 0; }
  .title { position: absolute; left: 0; top: 17px; transform-origin: 0 0; opacity: .55; transition: transform 150ms ease-out; pointer-events: none; }
  .raised .title { transform: translateY(-9px) scale(.8333); }
  input { position: absolute; inset: auto 0 8px; width: 100%; height: 22px; padding: 0; border: 0; background: none; color: inherit; font: inherit; outline: none; caret-color: currentColor; }
  .dots { -webkit-text-security: disc; }
  .pencil { flex: none; display: grid; place-items: center; width: 34px; height: 34px; pointer-events: none; }
  .row[aria-disabled='true'] .title { opacity: 1; } /* the whole row is dimmed */
  .adw-boxed-list[aria-disabled='true'] > * { filter: opacity(50%); }
  .row[aria-disabled='true'] .pencil .sym { opacity: .5; }
  .warning, .warning .title { color: var(--adw-warning); }
  .error, .error .title { color: var(--adw-destructive); --adw-accent: var(--adw-destructive); }
  .warning .title, .error .title { opacity: 1; }
</style>
