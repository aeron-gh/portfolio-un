<svelte:options css="injected" />

<script lang="ts">
  // The address bar (urlbar.css, urlbarView.css, UrlbarInput.mjs) in Yaru's field colours
  import { tick } from 'svelte';
  import arrowDown from './icons/arrow-down-12.svg?url';
  import goIcon from './icons/forward.svg?url';
  import starred from './icons/bookmark.svg?url';
  import starIcon from './icons/bookmark-hollow.svg?url';
  import defaultFavicon from './icons/defaultFavicon.svg?url';
  import close from './icons/close.svg?url';
  import google from './icons/google-favicon.png?url';
  import pinMask from './icons/badge-pin-mask.svg?url';
  import pinMark from './icons/badge-pin.svg?url';
  import glass from './icons/search-glass.svg?url';
  import secure from './icons/trust-icon-active.svg?url';
  import unguarded from './icons/trust-icon-disabled.svg?url';
  import warning from './icons/trust-icon-warning.svg?url';
  import type { MenuItem } from './Menu.svelte';
  import { fieldMenu } from './menus';
  import type { Fill } from './engines';
  import type * as Lists from './search';
  import { copy, marks, top, unprotected, type Handoff, type Mode, type Result, type Tab } from './session.svelte';
  import { copied, display, fixup, isSearch, isSecure, siteName } from './url';

  type Opener = { open: boolean; press: (e: MouseEvent) => void };
  let { tab, handoff = $bindable(''), shield, picker, star, lists, onnavigate, onmenu }: {
    tab: Tab; handoff: Handoff; shield: Opener; picker: Opener; star: Opener; lists: Promise<typeof Lists>; onnavigate: (url: string, newTab: boolean) => void; onmenu: (e: MouseEvent, items: MenuItem[]) => void;
  } = $props();

  let input = $state<HTMLInputElement>();
  let switcher = $state<HTMLElement>();
  let focused = $state(false);
  let open = $state(false);
  let typed = $state<string | null>(null); // null: the field shows the page's own address
  let selected = $state(-1);
  let fresh = false; // this press is the one that brought the keyboard here
  let full = $state(false); // the address with its https://, once the caret is put in it

  const blank = $derived(tab.kind === 'newtab' || tab.kind === 'blank');
  const mode = $derived(tab.mode);
  const web = $derived(/^https?:/.test(tab.url));
  let kit = $state.raw<typeof Lists>(); // not here until its file has loaded
  $effect(() => void lists.then((l) => (kit = l)));
  let fill = $state.raw<Fill | null>(null);
  const filled = $derived(!mode && fill && fill.text === typed ? fill : null);
  /** 1 if the first row is what was typed, not a suggestion. */
  const own = $derived((mode ? mode.to : typed?.trim()) ? 1 : 0);
  /** The arrow keys write a row's address in the field. */
  const picked = $derived(open && selected >= own ? rows[selected]?.to : undefined);
  const value = $derived(picked ?? filled?.value ?? typed ?? ((blank && !web) || mode ? '' : full ? tab.url : display(tab.url)));
  const lit = $derived(focused && handoff !== 'caret' && !picker.open);
  const trust = $derived(
    !web || blank ? null
      : tab.kind !== 'site' && tab.kind !== 'blocked' ? warning
      : !isSecure(tab.url) ? 'insecure' : unprotected[siteName(tab.url)] ? unguarded : secure,
  );

  $effect(() => {
    void tab.id; // another tab: its own address, nothing half typed
    typed = null;
    open = false;
    full = false;
  });

  const rows = $derived.by((): Result[] => {
    if (mode) return mode.list((typed ?? '').trim(), tab);
    // the shortcuts until something is typed, then what was typed: Google suggestions are not fetched
    if (typed === null || !typed.trim()) return top.links.map((l) => ({ icon: defaultFavicon, title: l.title, url: display(l.url), to: l.url, badge: [pinMark, pinMask] })); // never visited, so the globe
    const to = filled?.row.to ?? fixup(typed)!;
    const mine: Result = filled?.row ?? (isSearch(to)
      ? { icon: glass, title: typed.trim(), action: 'Search with Google', to }
      : { icon: defaultFavicon, title: /^[a-z]+:/i.test(typed.trim()) ? to : display(to), action: 'Visit', to });
    return [mine, ...(kit?.suggest(typed.trim(), tab, to) ?? [])];
  });

  /** Ctrl+L, Alt+D, F6: the field, all selected. list: with the shortcuts under it. */
  export async function focusField(list = false): Promise<void> {
    input?.focus();
    await tick();
    handoff = '';
    full = true;
    open = list;
    selected = -1;
    await tick();
    if (hasKeys()) input?.select(); // select() also takes the keyboard, from a panel or window opened since
  }
  /** New Tab's search box: the keys come here, and the box looks focused until something is typed. */
  export function takeKeys(): void {
    input?.focus();
    handoff = 'caret';
  }
  export const hasKeys = () => focused;
  /** handleRevert: the page's own address again. */
  export function revert(): void {
    typed = null;
    full = false;
    tab.mode = undefined;
  }
  const marked = $derived(star.open || marks.some((m) => m.url === tab.url)); // filled as soon as its panel opens
  /** Starts or ends a search mode. What was typed stays, but not the page's own address. */
  export async function search(to?: Mode, all = false): Promise<void> {
    input?.focus();
    handoff = '';
    typed ??= '';
    tab.mode = to;
    open = true;
    selected = first();
    await tick();
    input?.setSelectionRange(all ? 0 : value.length, value.length);
  }
  const first = () => own - 1; // only a search or an address has a row for Enter
  /** An engine's results for what is typed, or its start page. */
  export const results = (m: Mode) => (typed?.trim() ? m.to!(typed.trim()) : new URL(m.to!('')).origin);
  let picking = false;
  $effect(() => {
    if (picker.open) open = false;
    // SearchModeSwitcher "hidden": the keys go back to the field, unless a page took them
    else if (picking && !(document.activeElement instanceof HTMLIFrameElement)) input?.focus();
    picking = picker.open;
  });
  /** Ctrl+K, and Ctrl+Up or Down to the mode before or after. */
  export async function pick(step = 0): Promise<void> {
    const { ENGINES, LOCAL } = await lists;
    const all = [...ENGINES, ...LOCAL];
    const at = step && all.findIndex((m) => m.name === (mode?.name ?? 'Google'));
    void search(all.at((at + step) % all.length), !step);
  }

  // #maybeUntrimUrl: https:// comes back with a caret in the address, not while it is all selected.
  async function untrim(home = false): Promise<void> {
    const { value: short, selectionStart: a, selectionEnd: b } = input!;
    if (full || typed !== null || blank || (a === 0 && b === short.length)) return;
    const cut = tab.url.indexOf(short);
    const to = (i: number) => (home ? 0 : i === short.length ? tab.url.length : i + cut);
    full = true;
    await tick();
    input!.setSelectionRange(to(a!), to(b!));
  }
  function onclick(e: MouseEvent): void {
    if (fresh && input!.selectionStart === input!.selectionEnd) return input!.select();
    const at = e.detail === 2 ? document.caretPositionFromPoint?.(e.clientX, e.clientY)?.offset : undefined;
    // Chromium drops a clicked selection only after this event
    setTimeout(() => {
      if (at !== undefined) selectWord(at);
      void untrim();
    });
  }
  // layout.word_select.stop_at_punctuation: "example", where Chromium takes "example.com"
  function selectWord(at: number): void {
    const a = at - /[\p{L}\p{N}_]*$/u.exec(value.slice(0, at))![0].length;
    const b = at + /^[\p{L}\p{N}_]*/u.exec(value.slice(at))![0].length;
    if (a < b) input!.setSelectionRange(a, b);
  }

  /** Where Enter goes with no row picked. */
  const target = () => (mode ? (mode.to && typed?.trim() ? mode.to(typed.trim()) : null) : filled?.row.to ?? fixup(typed ?? value));
  function commit(to: string | null, newTab = false): void {
    if (!to) return;
    typed = null;
    tab.mode = undefined;
    open = false;
    onnavigate(to, newTab); // the page then takes the keyboard
  }

  let signed = $state(false); // the → button stays after a sign, though the field is empty again
  async function oninput(e: Event): Promise<void> {
    const text = (typed = input!.value);
    open = true;
    selected = first();
    signed = false;
    fill = null;
    // UrlbarShared.RESTRICT_TOKENS: one of these signs and a space starts a search mode
    const token = text[1] === ' ' && !mode ? '*%^>?'.indexOf(text[0]) : -1;
    // only at the end, and not after a paste, an undo or a deletion
    const { inputType = '', isComposing } = e as InputEvent;
    const fills = !mode && !isComposing && /^insert(?!From)/.test(inputType) && input!.selectionEnd === text.length;
    if (token < 0 && !fills) return;
    const { autofill, ENGINES, LOCAL } = kit ?? (await lists);
    if (typed !== text) return; // more was typed while the file loaded
    if (token >= 0) {
      typed = text.slice(2);
      signed = true;
      return void search([...LOCAL, ENGINES[0]][token]);
    }
    fill = autofill(text);
    if (!fill) return;
    input!.value = fill.value;
    input!.setSelectionRange(text.length, fill.value.length);
  }
  function take(row?: Result, newTab = false): void {
    if (!row?.run) return commit(row?.to ?? null, newTab);
    revert();
    open = false;
    row.run();
  }

  function onkeydown(e: KeyboardEvent): void {
    if (handoff === 'caret' && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) handoff = 'typing';
    const last = rows.length - 1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (e.altKey) return switcher?.focus(), switcher?.click();
      if (e.ctrlKey) return void pick(e.key === 'ArrowDown' ? 1 : -1);
      open = true;
      do selected = e.key === 'ArrowDown' ? (selected >= last ? -1 : selected + 1) : selected < 0 ? last : selected - 1;
      while (rows[selected]?.off);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const canonized = e.ctrlKey && typed && !mode ? fixup(typed, true) : null;
      if (!canonized && open && selected >= 0) return take(rows[selected], e.altKey);
      commit(canonized ?? target(), e.altKey);
    } else if (e.key === 'Backspace' && mode && !e.shiftKey && !input!.selectionEnd) {
      e.preventDefault();
      void search();
    } else if (e.key === 'Escape') {
      // UrlbarController: first the list closes, then a changed address goes back to the page's, then focus leaves.
      if (open && rows.length) {
        typed = picked ?? typed;
        open = false;
      }
      else if (typed !== null || mode) {
        revert();
        void tick().then(() => input?.select());
      } else input?.closest<HTMLElement>('.ff')?.focus({ preventScroll: true }); // the page has the keyboard then, so shortcuts still work
    }
  }

  /** What a copy takes: a page's own address, or the site filled in while typing, is copied in full. */
  function selection(): string {
    const { selectionStart: a, selectionEnd: b } = input!;
    if (typed === null && picked === undefined && !mode && web) return copied(value, a!, b!, tab.url);
    const text = value.slice(a!, b!);
    return filled && text === filled.value ? filled.row.to! : text;
  }
  function oncopy(e: ClipboardEvent): void {
    const text = selection();
    if (!text) return;
    e.preventDefault();
    e.clipboardData!.setData('text/plain', text);
    copy(text);
    if (e.type === 'cut') document.execCommand('delete');
  }
  function oncontextmenu(e: MouseEvent): void {
    e.preventDefault();
    e.stopPropagation();
    open = false;
    if (fresh) input!.select(); // UrlbarInput: a first press selects it all, the right button too
    fresh = false;
    onmenu(e, fieldMenu(input!, typed === null && web, selection(), (text) => commit(fixup(text))));
  }

  // UrlbarValueFormatter: the scheme, a subdomain and the path are drawn in a lighter tone.
  const parts = $derived.by((): [string, string, string] => {
    const shown = display(tab.url);
    const m = /^(http:\/\/)?([^/?#]+)(.*)$/.exec(shown);
    if (!web || !m) return ['', shown, ''];
    const host = m[2].replace(/:\d+$/, '');
    const labels = host.split('.');
    const base = /^[\d.]+$|^\[/.test(host) || labels.length <= 2 ? host : labels.slice(-2).join('.'); // ponytail: the last two labels, the public suffix list for co.uk names
    return [(m[1] ?? '') + host.slice(0, host.length - base.length), base, m[2].slice(host.length) + m[3]]; // a port is drawn light too
  });
</script>

<div class="urlbar" class:focused={lit}>
  {#if open && lit && rows.length}
    <div class="popup">
      {#await lists then { Results }}<Results {rows} {selected} words={typed ?? ''} onpick={take} />{/await}
    </div>
  {:else}
    <div class="background"></div>
  {/if}
  <div class="row-input">
    {#if trust && !mode && !((focused || picker.open) && (typed !== null || picked))}
      <button class="box" class:trust={typed === null} class:open={shield.open} class:label={trust === 'insecure'} onmousedown={shield.press} onclick={shield.press} title={trust === 'insecure' ? 'Connection is not secure' : undefined} aria-label="Site protection" tabindex="-1">
        {#if trust === 'insecure'}
          <!-- trust-icon-insecure.svg (Nova): the shield in the text colour, the slash in --icon-color-critical -->
          <svg width="16" height="16" viewBox="0 0 16 16" opacity=".9" aria-hidden="true"><path fill="currentColor" d="M4.737 4.173c-.456.228-.921.452-1.397.65-.524.218-.826.797-.719 1.377l.446 2.424c.175.952.484 1.77.917 2.426.884 1.338 2.086 2.503 3.384 3.275.39.23.867.234 1.246.009 1.23-.728 2.36-1.81 3.23-3.054l1.072 1.07c-.97 1.326-2.198 2.482-3.535 3.274A2.7 2.7 0 0 1 8.005 16c-.484 0-.97-.13-1.402-.387-1.49-.885-2.864-2.213-3.87-3.737-.545-.826-.929-1.83-1.141-2.98L1.146 6.47c-.234-1.268.447-2.545 1.618-3.032.288-.12.564-.261.846-.393zM6.43 1.474a2.77 2.77 0 0 1 3.117.013 20.2 20.2 0 0 0 3.678 2.001 2.75 2.75 0 0 1 1.628 3.031l-.444 2.385a8.4 8.4 0 0 1-.796 2.378l-1.13-1.13c.194-.46.349-.964.452-1.522l.444-2.386a1.24 1.24 0 0 0-.73-1.372 22 22 0 0 1-2.08-1c-.63-.343-1.26-.73-1.87-1.149a1.26 1.26 0 0 0-.713-.222c-.25 0-.501.073-.722.22-.444.296-.904.574-1.371.84L4.789 2.457c.561-.306 1.114-.63 1.642-.983"/><path style="fill: light-dark(#c52d4f, #ffb6bf)" d="M.72 1.22a.75.75 0 0 1 1.06 0l13.5 13.5a.75.75 0 1 1-1.06 1.06L.72 2.28a.75.75 0 0 1 0-1.06"/></svg>
          <span class="trust-label">Not Secure</span>
        {:else}<span class="i" style:--i="url({trust})"></span>{/if}
      </button>
    {:else}
      <div class="box switcher" class:open={picker.open} data-menu="fixed">
        <button class="pick" title="{mode?.name ?? 'Google'}, pick a search engine" tabindex={focused ? 0 : -1} bind:this={switcher}
          onkeydown={(e) => e.key === 'ArrowDown' && switcher!.click()} onmousedown={picker.press} onclick={picker.press}>
          {#if mode?.icon}<span class="i" style:--i="url({mode.icon})"></span>{:else}<img src={mode?.img ?? google} alt="" />{/if}
          {#if mode}<span class="name">{mode.name}</span>{:else}<span class="i drop" style:--i="url({arrowDown})"></span>{/if}
        </button>
        {#if mode}<button class="shut" title="Close" tabindex="-1" style:--i="url({close})" onmousedown={(e) => e.preventDefault()} onclick={() => void search()}></button>{/if}
      </div>
    {/if}
    <div class="field">
      <input
        bind:this={input}
        {value}
        placeholder={mode?.hint ?? 'Search with Google or enter address'}
        aria-label={mode?.label ?? 'Search with Google or enter address'}
        spellcheck="false"
        autocomplete="off"
        class:formatted={!focused && typed === null && web}
        {oninput}
        onmousedown={(e) => {
          fresh = !focused;
          if (handoff) handoff = 'typing';
          if (e.button === 0 && !open) ((open = true), (selected = -1));
        }}
        {onclick}
        onfocus={() => (focused = true)}
        onblur={() => ((focused = false), (open = false), (full = false), (handoff = ''))}
        onkeyup={(e) => void untrim(e.key === 'Home')}
        {onkeydown}
        {oncontextmenu}
        {oncopy}
        oncut={oncopy}
      />
      {#if !focused && typed === null && web}
        <div class="shown" aria-hidden="true"><span class="dim">{parts[0]}</span>{parts[1]}<span class="dim">{parts[2]}</span></div>
      {/if}
    </div>
    {#if lit && (typed || (signed && mode))}
      <button class="box" title="Go to the address in the Location Bar" tabindex="-1" onmousedown={(e) => e.preventDefault()} onclick={() => commit(target())}>
        <span class="i" style:--i="url({goIcon})"></span>
      </button>
    {:else if !blank && !mode}
      {#if tab.zoom !== 1}
        <button class="box zoom" title="Reset zoom level (Ctrl+0)" tabindex="-1" onclick={() => (tab.zoom = 1)}>{Math.round(tab.zoom * 100)}%</button>
      {/if}
      <button class="box star" class:open={star.open} class:marked title="{marked ? 'Edit this bookmark' : 'Bookmark this page'} (Ctrl+D)" tabindex="-1" onclick={star.press}>
        <span class="i" style:--i="url({marked ? starred : starIcon})"></span>
      </button>
    {/if}
  </div>
</div>

<style>
  /* #urlbar-container: 275px plus room for one button (urlbar.css, toolbarbuttons.css) */
  .urlbar {
    position: relative; flex: 400 0 auto; /* grows 400 to each spring's 80 */
    width: calc(var(--urlbar-min) + 40px); height: 32px; margin: 0 5px; font-size: 15.4px;
  }
  .background {
    position: absolute; inset: 0; border-radius: 24px; background: var(--field-bg); pointer-events: none;
  }
  /* A drag takes the keys, and the look of having them. */
  :global(:root:not([data-dnd])) .focused .background { background: var(--field-focus-bg); }
  .popup {
    position: absolute; z-index: 5; top: -8px; left: -8px; right: -8px; padding: 40px 8px 0; border-radius: 24px;
    background: var(--field-focus-bg); color: var(--field-focus-text); box-shadow: 0 0 14px rgb(0 0 0 / .13);
  }
  .row-input {
    position: relative; z-index: 6; display: flex; align-items: center; height: 32px; padding: 0 4px; box-sizing: border-box;
    border-radius: 24px; color: var(--toolbar-text);
  }
  :global(:root:not([data-dnd])) .focused .row-input { outline: 2px solid color-mix(in srgb, var(--accent) 50%, transparent); outline-offset: -2px; color: var(--field-focus-text); }
  /* #trust-icon-container, #star-button-box: 24px boxes, 4px of padding, 13px corners. */
  .box {
    display: flex; align-items: center; justify-content: center; height: 24px; min-width: 24px; padding: 0 4px; box-sizing: border-box;
    border: 0; border-radius: 13px; background: none; color: inherit; font: inherit;
  }
  .box:hover { background: color-mix(in srgb, currentColor 22%, transparent); }
  .box.label { background: color-mix(in srgb, currentColor 16%, transparent); }
  .box.label:hover { background: color-mix(in srgb, currentColor 22%, transparent); }
  .box.open { background: color-mix(in srgb, currentColor 30%, transparent); }
  .trust-label { position: relative; top: 1px; margin: 0 3.6667px; line-height: 18px; white-space: nowrap; }
  .switcher { padding: 0; background: color-mix(in srgb, currentColor 16%, transparent); }
  .pick { display: flex; align-items: center; gap: 7.3333px; height: 24px; padding: 0 8.3333px; border: 0; background: none; color: inherit; font: inherit; line-height: 18px; white-space: nowrap; }
  .switcher img { display: block; width: 16px; height: 16px; }
  .shut { width: 16px; height: 16px; margin: 0 8.3333px 0 -1px; padding: 0; border: 0; border-radius: 24px; background: none; color: inherit; }
  .shut::before { content: ''; display: block; height: 16px; background: currentColor; mask: var(--i) center / 10px no-repeat; opacity: .6; }
  .shut:hover { background: color-mix(in srgb, currentColor 22%, transparent); }
  .shut:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .zoom { height: auto; margin-inline: 6px; font-size: .8em; padding: 3px 7px; background: color-mix(in srgb, currentColor 16%, transparent); }
  .i { display: block; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / contain no-repeat; flex: none; }
  .marked .i { background: var(--accent); }
  .name { position: relative; top: 1px; }
  .i.drop { width: 12px; height: 12px; transition: transform .3s ease-in-out; }
  .open .drop { transform: rotate(-180deg); }
  .field { position: relative; flex: 1; min-width: 0; height: 32px; margin-inline: .45em; } /* --urlbar-input-gap */
  input {
    width: 100%; height: 100%; padding: 0; border: 0; outline: none; background: none; color: inherit; font: inherit; line-height: 32px;
  }
  input::placeholder { color: color-mix(in srgb, currentColor 54%, transparent); opacity: 1; }
  /* Firefox draws the letters 1px lower than Chromium, but not the selection: they are their own shadow. */
  input { -webkit-text-fill-color: transparent; text-shadow: 0 1px currentColor; }
  input::selection { background: var(--accent); color: transparent; text-shadow: 0 1px #fff; }
  input.formatted { color: transparent; }
  .shown { position: absolute; inset: 1px 0 -1px; line-height: 32px; white-space: pre; overflow: hidden; pointer-events: none; }
  .dim { color: color-mix(in srgb, currentColor 56%, transparent); }

</style>
