<svelte:options css="injected" />

<script lang="ts">
  import errorIcon from '../document-viewer/icons/dialog-error-symbolic.svg?url';
  import './adw.css';

  // GtkEntry (libadwaita 1.9), with a button at its end when it has an icon.
  let { value = $bindable(''), label, hidden = false, state: look, marked = true, lead, icon: own, iconLabel, onicon, placeholder, disabled = false, locked = false, maxlength, title, basis, oninput }: {
    value?: string;
    label: string;
    /** gtk_entry_set_visibility: dots in place of the letters. */
    hidden?: boolean;
    state?: 'error' | 'warning';
    /** widget_set_error in Settings adds an icon to a wrong entry, libnma's does not. */
    marked?: boolean;
    /** An icon before the text. */
    lead?: string;
    icon?: string;
    iconLabel?: string;
    onicon?: (button: HTMLElement) => void;
    placeholder?: string;
    disabled?: boolean;
    /** It takes no text, but its icon still works. */
    locked?: boolean;
    maxlength?: number;
    title?: string;
    /** Its natural width among others in a row, which share what is left. */
    basis?: number;
    oninput?: () => void;
  } = $props();
  const icon = $derived(look === 'error' && marked ? errorIcon : own);
</script>

<span class={['entry', look]} class:disabled {title} style:flex-basis={basis && `${basis}px`}>
  {#if lead}<span class="sym lead" style:--icon={`url(${lead})`}></span>{/if}
  <!-- hidden by style: a password field would have the browser offer to save it -->
  <input class:dots={hidden && value !== ''} type="text" bind:value aria-label={label} aria-invalid={look === 'error' || undefined} {placeholder} {disabled} readonly={locked} tabindex={locked ? -1 : undefined} {maxlength} autocomplete="off" autocapitalize="off" spellcheck="false" {oninput} />
  {#if icon}<button class="icon" class:plain={!onicon} tabindex="-1" aria-label={iconLabel} title={iconLabel} {disabled} onclick={(e) => onicon?.(e.currentTarget)}><span class="sym" style:--icon={`url(${icon})`}></span></button>{/if}
</span>

<style>
  /* entry: 34px, the box at 10% of the text's colour, so a wrong one turns red with its text. */
  .entry { flex: 1; display: flex; align-items: center; gap: 6px; min-width: 0; height: 34px; padding: 0 9px; border-radius: 9px; background: color-mix(in srgb, currentColor 10%, transparent); }
  .entry:focus-within { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .error { color: var(--adw-destructive); --entry-fg: var(--adw-destructive); --adw-accent: var(--adw-destructive); }
  .warning { color: var(--adw-warning); --entry-fg: var(--adw-warning); --adw-accent: var(--adw-warning); }
  .disabled { filter: opacity(50%); }
  input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; outline: none; caret-color: currentColor; }
  input::placeholder { color: inherit; opacity: .55; }
  .dots { -webkit-text-security: disc; }
  .lead { flex: none; opacity: .35; } /* insensitive */
  .icon { flex: none; display: grid; place-items: center; width: 16px; height: 34px; opacity: .7; }
  .icon:hover { opacity: 1; }
  .icon:active { opacity: .8; }
  .icon.plain { pointer-events: none; }
</style>
