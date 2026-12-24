<svelte:options css="injected" />

<script lang="ts">
  import type { Snippet } from 'svelte';
  import bullet from './assets/bullet-symbolic.svg?url';
  import tick from './assets/check-symbolic.svg?url';
  import './adw.css';

  // GtkCheckButton with its text. `radio` makes it one of the group `name`.
  let { checked, radio = false, name, disabled = false, onchange, children }: {
    checked: boolean;
    radio?: boolean;
    name?: string;
    disabled?: boolean;
    onchange: (checked: boolean) => void;
    children: Snippet;
  } = $props();
</script>

<label class="checkbutton" class:disabled>
  <input type={radio ? 'radio' : 'checkbox'} {name} {checked} {disabled} style:--mark={`url(${radio ? bullet : tick})`} onchange={(e) => onchange(e.currentTarget.checked)} />
  <span>{@render children()}</span>
</label>

<style>
  /* checkbutton.text-button: 4px all round, a 20px box, 4px, the text. */
  .checkbutton { display: flex; align-items: center; gap: 4px; min-height: 28px; padding: 0 4px; border-radius: 9px; }
  :global(:root[data-focus-ring]) .checkbutton:focus-within { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  input {
    flex: none; appearance: none; width: 20px; height: 20px; margin: 0; border-radius: 6px; outline: none;
    box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 15%, transparent); transition: background 200ms var(--ease), box-shadow 200ms var(--ease);
  }
  input[type='radio'] { border-radius: 50%; }
  input:hover { box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 20%, transparent); }
  input:active { background: color-mix(in srgb, currentColor 25%, transparent); box-shadow: none; }
  input:checked { background: var(--accent); box-shadow: none; }
  input:checked:hover { background: color-mix(in srgb, white 10%, var(--accent)); }
  input:checked:active { background: color-mix(in srgb, rgb(0 0 6) 20%, var(--accent)); }
  input:checked::before { content: ''; display: block; width: 20px; height: 20px; background: #fff; mask: var(--mark) center / 14px no-repeat; }
  .disabled { filter: opacity(50%); }
</style>
