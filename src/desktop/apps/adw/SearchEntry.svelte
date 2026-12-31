<script lang="ts">
  import { icon } from '../icons';

  // GtkSearchEntry (GTK 4.22): a find icon, the text, and a clear icon once there is text.
  let { value = $bindable(''), chars, placeholder = 'Search', clear = true, oninput, onkeydown }: {
    value?: string;
    /** width-chars: the text's natural width, at Pango's 8px approximate char width in Ubuntu Sans 11pt. */
    chars: number;
    placeholder?: string;
    /** false: a plain GtkEntry with a find icon. */
    clear?: boolean;
    oninput?: () => void;
    onkeydown?: (e: KeyboardEvent) => void;
  } = $props();
</script>

<label class="entry">
  <span class="sym" style:--icon={`url(${icon('edit-find-symbolic')})`}></span>
  <input type="text" role="searchbox" style:width="{chars * 8}px" bind:value {placeholder} aria-label={placeholder} spellcheck="false" autocomplete="off" {oninput} {onkeydown} />
  <!-- The clear icon keeps its room while hidden. -->
  {#if clear}<button class="clear" class:gone={!value} tabindex="-1" aria-label="Clear Entry" title="Clear Entry" onmousedown={(e) => e.preventDefault()} onclick={() => ((value = ''), oninput?.())}>
    <span class="sym" style:--icon={`url(${icon('edit-clear-symbolic')})`}></span>
  </button>{/if}
</label>

<style>
  .entry {
    display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 34px; padding: 0 9px; border-radius: 9px;
    background: color-mix(in srgb, currentColor 10%, transparent); outline: 0 solid transparent; transition: outline-color 200ms var(--ease);
  }
  .entry:focus-within { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .entry .sym { opacity: .7; }
  .clear { display: grid; place-items: center; }
  .clear.gone { visibility: hidden; }
  .clear:hover .sym { opacity: 1; }
  input { flex: 1 1 auto; min-width: 0; border: 0; outline: none; background: none; color: inherit; font: inherit; }
  input::placeholder { color: inherit; opacity: .55; }
</style>
