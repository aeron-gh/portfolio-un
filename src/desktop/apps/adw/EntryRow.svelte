<script lang="ts">
  import './adw.css';
  import apply from './assets/adw-entry-apply-symbolic.svg?url';
  import edit from './assets/adw-entry-edit-symbolic.svg?url';

  // AdwEntryRow: the title sits where the text would be until the row is focused or has text, then moves above it.
  let { title, value = $bindable(''), warning = false, onactivate, onapply }: {
    title: string;
    value?: string;
    warning?: boolean;
    onactivate?: () => void;
    /** show-apply-button: a change counts only once it is applied, with the check mark or Enter. */
    onapply?: (value: string) => void;
  } = $props();
  let focused = $state(false);
  let changed = $state(false);

  function accept() {
    changed = false;
    onapply?.(value);
  }
</script>

<label class="adw-boxed-list row" class:raised={focused || !!value || changed} class:focused class:warning>
  <span class="title">{title}</span>
  <input
    bind:value
    aria-label={title}
    spellcheck="false"
    oninput={() => (changed = !!onapply)}
    onfocus={() => (focused = true)}
    onblur={() => (focused = false)}
    onkeydown={(e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (changed) accept();
        else onactivate?.();
      }
    }}
  />
  {#if changed}
    <button class="adw-button suggested circular end" aria-label="Apply" title="Apply" onclick={accept}><span class="sym" style:--icon={`url(${apply})`}></span></button>
  {:else if !focused}
    <span class="end pencil"><span class="sym" style:--icon={`url(${edit})`}></span></span>
  {/if}
</label>

<style>
  /* row.entry in a boxed list: 54px high as measured, its title in the .subtitle style once it has moved up. */
  /* list > row 2px, header 6px, editable area 6px: the text starts 14px in. */
  .row { position: relative; display: block; min-height: 54px; padding: 0 14px; cursor: text; }
  .row.focused { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -1px; }
  .title { position: absolute; left: 14px; top: 17px; transform-origin: 0 0; opacity: .55; transition: transform 150ms ease-out; pointer-events: none; }
  .raised .title { transform: translateY(-9px) scale(.8333); }
  input { position: absolute; left: 14px; right: 14px; bottom: 8px; height: 22px; padding: 0; border: 0; background: none; color: inherit; font: inherit; outline: none; caret-color: currentColor; }
  .row:has(.end) input { right: 54px; } /* the icon's 34px and its 6px margin */
  .end { position: absolute; right: 14px; top: 10px; }
  .pencil { display: grid; place-items: center; width: 34px; height: 34px; pointer-events: none; }
  .warning, .warning .title { color: var(--adw-warning); }
  .warning .title { opacity: 1; }
</style>
