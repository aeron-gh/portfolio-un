<svelte:options css="injected" />

<script module lang="ts">
  // Shared by every tab: the tick boxes are settings, and a new bar starts with the last search (_lastFindValue).
  const shared = $state({ text: '', all: false, caps: false, marks: false, words: false });
</script>

<script lang="ts">
  // Find in Page (toolkit findbar.js, findbar.css), one bar for each tab
  import { tick, untrack } from 'svelte';
  import { asker, type Found } from './find';
  import down from './icons/arrow-down.svg?url';
  import cross from './icons/close.svg?url';
  import up from './icons/arrow-up.svg?url';
  import type { Tab } from './session.svelte';

  let { tab, page }: { tab: Tab; page: HTMLElement } = $props();
  let bar = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  let shown = $state(false);
  let text = $state(shared.text);
  let found = $state<Found | null>(null);
  let back = $state(false); // the last search went backwards
  const ask = $derived.by(() => {
    void [tab.shown, tab.kind]; // each page needs a search of its own
    return asker(page);
  });
  const missing = $derived(found?.total === 0 && !!text);

  $effect(() => {
    void ask; // another page: what was found before says nothing about it
    untrack(() => (found = null));
  });

  async function search(step: -1 | 0 | 1): Promise<void> {
    shared.text = text;
    back = step < 0;
    const { all, caps, marks, words } = shared;
    const answer = tab.loading ? null : ((await ask({ find: { text, all, caps, marks, words, step } })) as Found | null);
    found = answer && { ...answer, wrapped: answer.wrapped && step !== 0 };
  }

  /** Ctrl+F: shows the bar, with the text selected in the page if there is some. */
  export async function open(): Promise<void> {
    const selected = shown ? '' : ((await ask({ selected: true })) as string | null);
    if (selected) text = selected;
    shown = true;
    await tick();
    field?.focus({ preventScroll: true });
    field?.select();
  }
  /** Ctrl+G and F3: the bar stays hidden, unless there is nothing to look for or nothing found. */
  export async function again(step: -1 | 1): Promise<void> {
    if (!text) return open();
    await search(step);
    if (!shown && found?.total === 0) await open();
  }
  function close(): void {
    shown = false;
    found = null;
    bar?.closest<HTMLElement>('.ff')?.focus({ preventScroll: true });
    void ask({ close: true });
  }

  function onkeydown(e: KeyboardEvent): void {
    const inField = e.target === field;
    const letter = e.altKey && !e.ctrlKey ? ({ a: 'all', c: 'caps', i: 'marks', w: 'words' } as const)[e.key.toLowerCase()] : undefined;
    if (e.key === 'Escape') close();
    else if (letter) toggle(letter);
    else if (inField && e.key === 'Enter' && e.ctrlKey) toggle('all');
    else if (inField && e.key === 'Enter') { if (text) void search(e.shiftKey ? -1 : 1); }
    else if (inField && !e.ctrlKey && !e.altKey && /^(Arrow(Up|Down)|Page(Up|Down))$/.test(e.key)) void ask({ scroll: e.key.endsWith('Up') ? -1 : 1, pages: e.key.startsWith('P') });
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  function toggle(name: 'all' | 'caps' | 'marks' | 'words'): void {
    shared[name] = !shared[name];
    if (text) void search(0);
  }
</script>

{#snippet box(name: 'all' | 'caps' | 'marks' | 'words', before: string, key: string, after: string, title: string)}
  <label {title}><input type="checkbox" checked={shared[name]} onchange={() => toggle(name)} /><span>{before}<u>{key}</u>{after}</span></label>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="findbar" class:shown bind:this={bar} {onkeydown} data-menu="">
  <div class="row">
    <input class="field" class:missing aria-label="Find in page" placeholder="Find in page" spellcheck="false" autocomplete="off" bind:this={field} bind:value={text} oninput={() => search(0)} />
    <button class="step" style:--i="url({up})" title="Find the previous occurrence of the phrase" aria-label="Previous" disabled={!text} onclick={() => search(-1)}></button>
    <button class="step" style:--i="url({down})" title="Find the next occurrence of the phrase" aria-label="Next" disabled={!text} onclick={() => search(1)}></button>
    <span class="gap"></span>
    {@render box('all', 'Highlight ', 'A', 'll', 'Highlight all occurrences of the phrase')}
    {@render box('caps', 'Match ', 'C', 'ase', 'Search with case sensitivity')}
    {@render box('marks', 'Match D', 'i', 'acritics', 'Distinguish between accented letters and their base letters (for example, when searching for “resume”, “résumé” will not be matched)')}
    {@render box('words', '', 'W', 'hole Words', 'Search whole words only')}
    {#if found && text}
      {#if found.total}<span class="count">{found.total < 0 ? 'More than 1000 matches' : `${found.current} of ${found.total} ${found.total === 1 ? 'match' : 'matches'}`}</span>{/if}
      {#if missing}<span class="count bold">Phrase not found</span>
      {:else if found.wrapped}<span class="count">{back ? 'Reached top of page, continued from bottom' : 'Reached end of page, continued from top'}</span>{/if}
    {/if}
  </div>
  <button class="close" style:--i="url({cross})" title="Close find bar" aria-label="Close find bar" onclick={close}></button>
</div>

<style>
  .findbar {
    position: relative; flex: none; display: flex; box-sizing: border-box; height: 45px; margin-bottom: -45px; padding: 6px 0;
    border-top: 1px solid var(--separator); background: var(--toolbar-bg); color: var(--toolbar-text);
    visibility: hidden; transition: margin-bottom .15s ease-in-out, visibility 0s .15s;
  }
  .findbar.shown { margin-bottom: 0; visibility: inherit; transition-delay: 0s; }
  .row { display: flex; align-items: center; flex: 1; min-width: 0; margin-left: 8px; padding-left: 3.6667px; overflow: hidden; white-space: nowrap; line-height: 18px; }
  .row, .close { opacity: 0; transition: opacity .15s ease-in-out; }
  .shown .row, .shown .close { opacity: 1; }
  .field {
    flex: none; box-sizing: border-box; width: 264px; height: 28px; margin: 0 8px 0 0; padding: 0 0 0 11px; font: inherit;
    border: 1px solid var(--check-border); border-radius: 24px; outline: none; background: var(--field-bg); color: var(--toolbar-text);
  }
  .field::placeholder { color: inherit; opacity: .54; }
  .field:focus { border-color: transparent; outline: 2px solid var(--accent); outline-offset: -2px; background: var(--field-focus-bg); color: var(--field-focus-text); }
  .field.missing { background: rgb(226 40 80 / .3); color: inherit; }
  .step { flex: none; width: 30.6667px; height: 23.3333px; padding: 0; border: 0; border-radius: 99px; background: none; }
  .step::before, .close::before { content: ''; display: block; height: 100%; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .step:disabled { opacity: .4; }
  .step:enabled:hover, .close:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .step:enabled:hover:active, .close:hover:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .step:focus-visible, .close:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .gap { flex: none; width: 8px; }
  label { flex: none; display: flex; align-items: center; margin: 0 8px; }
  label input {
    flex: none; box-sizing: border-box; width: 16px; height: 16px; margin: 0 7.3333px 0 0; appearance: none;
    border: 1px solid var(--check-border); border-radius: 4px; background: var(--check-bg);
  }
  label input:checked {
    border-color: var(--accent);
    background: var(--accent) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='M3.5 7.3 6 9.8l4.6-5.3' fill='none' stroke='%23fff' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 14px no-repeat;
  }
  label input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  u { text-underline-offset: 2px; }
  .count { flex: none; margin: 0 8px 0 12px; }
  .bold { font-weight: 600; }
  .close { flex: none; width: 32.6667px; margin: 2px 8px; padding: 0; border: 0; border-radius: 99px; background: none; }
</style>
