<!-- St.PasswordEntry and its caps lock line: in the password windows, at the login and on the lock screen. -->
<svelte:options css="injected" />

<script lang="ts" module>
  import balls from './fonts/password-balls.woff?url';

  // The Shell's password dots are larger than a browser's. This font has only them.
  const face = new FontFace('Password Balls', `url(${balls})`, { unicodeRange: 'U+2022, U+25CF' });
  document.fonts.add(face);
  void face.load().catch(() => {});

  // ponytail: a page cannot see the clipboard, so Paste waits for a copy made in here
  let copied = false;
  document.addEventListener('copy', () => (copied = true));
</script>

<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion';
  import { slide } from 'svelte/transition';
  import type { MenuItem } from './menu';
  import type PopupMenuView from './PopupMenu.svelte';
  import { loadPopupMenu } from './surfaces';
  import reveal from '../apps/icons/view-reveal-symbolic.svg?url';
  import conceal from '../apps/icons/view-conceal-symbolic.svg?url';

  let { value = $bindable(''), label = 'Password', placeholder = label, secret = true }: {
    value?: string;
    label?: string;
    placeholder?: string;
    /** false: a plain entry, for a name. */
    secret?: boolean;
  } = $props();
  let shown = $state(false);
  let caps = $state(false);
  const look = (e: KeyboardEvent) => (caps = e.getModifierState('CapsLock'));

  // shellEntry.js: the menu of a right-click.
  let box = $state<HTMLElement>();
  let input = $state<HTMLInputElement>();
  let menu = $state.raw<{ at: DOMRect; items: MenuItem[]; chosen: string } | null>(null);
  let PopupMenu = $state.raw<typeof PopupMenuView | null>(null);
  const MENU = 220;
  function oncontextmenu(e: MouseEvent) {
    e.preventDefault();
    const chosen = secret && !shown ? '' : value.slice(input!.selectionStart!, input!.selectionEnd!);
    const r = box!.getBoundingClientRect();
    const x = r.x + 9 + ((e.clientX - r.x) / r.width) * (r.width - 18); // boxpointer.js: the same share of the width inside the padding
    menu = {
      at: new DOMRect(x, r.y, MENU, r.height),
      chosen,
      items: [
        { kind: 'item', id: 'copy', label: 'Copy', disabled: !chosen },
        { kind: 'item', id: 'paste', label: 'Paste', disabled: !copied },
        ...(secret ? [{ kind: 'item' as const, id: 'show', label: shown ? 'Hide Text' : 'Show Text' }] : []),
      ],
    };
    if (!PopupMenu) loadPopupMenu().then((m) => (PopupMenu = m.default)).catch(() => (menu = null));
  }
  async function choose(id: string) {
    if (id === 'show') shown = !shown;
    else if (id === 'copy') await navigator.clipboard.writeText(menu!.chosen).then(() => (copied = true), () => {});
    else {
      const text = await navigator.clipboard.readText().catch(() => '');
      input?.focus();
      if (text) document.execCommand('insertText', false, text); // over what is chosen, and Ctrl+Z takes it back
    }
  }
</script>

<svelte:window onkeydown={look} onkeyup={look} />

<div class="entry" role="presentation" bind:this={box} {oncontextmenu}>
  <!-- dots by style: a password field would have the browser offer to save it -->
  <input class:dots={secret && value && !shown} bind:this={input} bind:value {placeholder} aria-label={label} autocomplete="off" autocapitalize="off" spellcheck="false" />
  {#if secret}
    <button type="button" tabindex="-1" aria-label={shown ? 'Hide Password' : 'Show Password'} onmousedown={(e) => e.preventDefault()} onclick={() => (shown = !shown)}>
      <span class="sym" style:--icon={`url(${shown ? conceal : reveal})`}></span>
    </button>
  {/if}
</div>
{#if menu && PopupMenu}<PopupMenu items={menu.items} anchor={menu.at} label={label} first onactivate={choose} onclose={() => (menu = null)} />{/if}
{#if secret && caps}<p transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}>Caps lock is on</p>{/if}

<style>
  /* The colours and the size come from the window around it. */
  .entry { position: relative; display: flex; align-items: center; gap: 6px; box-sizing: border-box; width: var(--entry-width); margin-bottom: var(--entry-gap); padding: var(--entry-pad) 9px; border-radius: 8px; background: var(--entry); color: color-mix(in srgb, var(--entry-fg) 70%, transparent); }
  .entry:hover { background: var(--entry-hover); color: var(--entry-fg); }
  .entry:focus-within { background: var(--entry-focus); color: var(--entry-fg); box-shadow: var(--entry-ring); }
  input { flex: 1; min-width: 0; height: 18px; padding: 0 0 0 2px; /* clutter-text.c, TEXT_PADDING */ border: 0; background: none; color: inherit; font: inherit; outline: none; }
  input::placeholder { color: color-mix(in srgb, var(--entry-fg) 70%, transparent); opacity: 1; }
  .dots { -webkit-text-security: disc; font-family: 'Password Balls', var(--font-ubuntu); }
  button { display: grid; padding: 0 4px; margin: -1px 0; }
  p { margin: 0; font-size: .818em; line-height: 16px; padding-bottom: 8px; color: var(--caps); } /* .caps-lock-warning-label */
</style>
