<svelte:options css="injected" />

<script lang="ts" module>
  import toolbarIcon from './icons/bookmarks-toolbar.svg?url';
  import menuIcon from './icons/bookmarks-menu.svg?url';
  import folderIcon from './icons/folder.svg?url';
  import type { Folder } from './session.svelte';

  const FOLDERS: Record<Folder, { label: string; icon: string }> = {
    toolbar: { label: 'Bookmarks Toolbar', icon: toolbarIcon },
    menu: { label: 'Bookmarks Menu', icon: menuIcon },
    other: { label: 'Other Bookmarks', icon: folderIcon },
  };
  const ALL = Object.keys(FOLDERS) as Folder[];
  // browser.bookmarks.defaultLocation, and editDialog.showForNewBookmarks and confirmationHintShowCount
  const kept = { folder: 'toolbar' as Folder, editor: true, hints: 0 };
</script>

<script lang="ts">
  // The panel under the address bar's star (browser-places.js StarUI, #editBookmarkPanel)
  import { onMount, tick } from 'svelte';
  import down from './icons/arrow-down.svg?url';
  import down12 from './icons/arrow-down-12.svg?url';
  import right from './icons/arrow-right.svg?url';
  import up from './icons/arrow-up.svg?url';
  import Menu from './Menu.svelte';
  import Panel, { type PanelProps } from './Panel.svelte';
  import { marks } from './session.svelte';

  let { anchor, tab, act, onclose }: PanelProps = $props();
  // svelte-ignore state_referenced_locally
  const { id, url, icon } = tab;
  const old = marks.find((m) => m.url === url);
  // svelte-ignore state_referenced_locally
  let title = $state(old?.title ?? (tab.title || url));
  let folder = $state<Folder>(old?.folder ?? kept.folder);
  let editor = $state(kept.editor);
  let tree = $state(false);
  let list = $state<DOMRect | null>(null);
  let field = $state<HTMLInputElement>();
  let select = $state<HTMLElement>();
  let folders = $state<HTMLElement>();
  const asks = old || kept.editor;

  let drop = false; // Cancel, Remove and Escape save nothing. Every other way out does.
  const cancel = () => ((drop = true), onclose());
  function remove(): void {
    if (old) marks.splice(marks.indexOf(old), 1);
    cancel();
  }
  function put(to: Folder): void {
    if (to !== folder && to === 'toolbar') act.showToolbar();
    folder = to;
  }

  /** In the tree the keyboard sits on the chosen folder. */
  function choose(to: Folder): void {
    put(to);
    (folders!.children[ALL.indexOf(to)] as HTMLElement).focus();
  }
  function unfold(): void {
    tree = true;
    void tick().then(() => choose(folder));
  }

  // A new bookmark's panel closes by itself, unless the pointer is on it or something in it was used.
  let alone = !old;
  let timer = 0;
  const wait = () => alone && (timer = window.setTimeout(onclose, 3500));
  const stay = () => ((alone = false), clearTimeout(timer));

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!asks) onclose();
    else wait();
    field?.select();
    if (!old && folder === 'toolbar') act.showToolbar();
    return () => {
      clearTimeout(timer);
      void tick().then(() => before?.isConnected && before.focus({ preventScroll: true }));
      if (drop) return;
      kept.editor = editor;
      if (folder !== (old?.folder ?? kept.folder)) kept.folder = folder;
      if (old) return void Object.assign(old, { title, folder });
      marks.unshift({ url, title, icon, folder });
      if (kept.hints++ < 3) act.saved();
    };
  });
  $effect(() => {
    if (tab.id !== id || tab.url !== url) onclose();
  });
  function onkeydown(e: KeyboardEvent): void {
    stay();
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && folders?.contains(e.target as Node)) return e.preventDefault(), choose(ALL[ALL.indexOf(folder) + step] ?? folder);
    if (e.key !== 'Enter' || (e.target as Element).closest('.round, .new, .drop')) return;
    e.preventDefault();
    onclose();
  }
</script>

{#if asks}
  <Panel {anchor} {onclose} onescape={cancel} width={25} views={{ main: { body, bare: true } }} />
{/if}
{#if list}
  <!-- a menu opens 3px off the pointer, and a select's list right below its button -->
  <Menu
    x={list.left - 3} y={list.bottom - 3} width={list.width} first={ALL.indexOf(folder)} onclose={() => (list = null)}
    items={[...ALL.map((f) => ({ ...FOLDERS[f], run: () => put(f) })), ...(tree ? [] : ['sep' as const, { label: 'Choose…', icon: folderIcon, run: unfold }])]}
  />
{/if}

{#snippet body()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="star" onpointerenter={() => clearTimeout(timer)} onpointerleave={wait} onpointerdown={stay} oninput={stay} {onkeydown}>
    <h1>{old ? 'Edit' : 'Add'} bookmark</h1>
    <div class="line" role="separator"></div>
    <div class="fields">
      <label><span class="name"><u>N</u>ame</span><input class="text" type="text" spellcheck="false" autocomplete="off" bind:this={field} bind:value={title} /></label>
      <span class="name place"><u>L</u>ocation</span>
      <div class="row">
        <button
          class="select" role="combobox" aria-label="Location" aria-haspopup="listbox" aria-expanded={!!list} aria-controls={undefined}
          bind:this={select} onclick={() => (list = select!.getBoundingClientRect())}
        >
          <span class="i" style:--i="url({FOLDERS[folder].icon})"></span><span class="at">{FOLDERS[folder].label}</span><span class="i small" style:--i="url({down12})"></span>
        </button>
        <button class="round" title={tree ? 'Hide' : 'Show all the bookmarks folders'} aria-expanded={tree} onclick={() => (tree ? (tree = false) : unfold())}>
          <span class="i" style:--i="url({tree ? up : down})"></span>
        </button>
      </div>
      {#if tree}
        <!-- ponytail: the folder in Bookmarks Menu does not open, and New Folder makes none -->
        <div class="tree" role="listbox" aria-label="Folders" bind:this={folders}>
          {#each ALL as f (f)}
            <button role="option" aria-selected={f === folder} tabindex={f === folder ? 0 : -1} onclick={() => choose(f)}>
              <span class="twisty" style:--i="url({f === 'menu' ? right : ''})"></span><span class="i" style:--i="url({FOLDERS[f].icon})"></span>{FOLDERS[f].label}
            </button>
          {/each}
        </div>
        <button class="new">New F<u>o</u>lder</button>
      {/if}
    </div>
    <label class="check"><input type="checkbox" bind:checked={editor} /><span><u>S</u>how editor when saving</span></label>
    <div class="foot">
      <button class="btn drop" onclick={remove}>{#if old}<u>R</u>emove bookmark{:else}<u>C</u>ancel{/if}</button>
      <button class="btn" onclick={onclose}>S<u>a</u>ve</button>
    </div>
  </div>
{/snippet}

<style>
  h1 { margin: 0; padding: 13px 8px; font-size: inherit; font-weight: 600; line-height: 18px; text-align: center; }
  .line { margin: 0 24px 4px; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  .fields { padding: 11.7333px 16px 16px; }
  .name { display: block; margin-bottom: 4px; line-height: 18px; }
  .place { margin-top: 16px; }
  .text {
    display: block; box-sizing: border-box; width: 100%; height: 34.6667px; padding: 7.3333px; border: 1px solid var(--check-border);
    border-radius: 12px; outline: none; background: none; color: inherit; font: inherit;
  }
  .text:focus { border-color: transparent; outline: 2px solid var(--accent); outline-offset: -1px; }
  .text::selection { background: var(--accent); color: #fff; }
  .row { display: flex; gap: 4px; }
  .select {
    flex: 1; display: flex; align-items: center; gap: 3.6667px; height: 34.6667px; padding: 0 11px 0 14.6667px; border: 1px solid var(--check-border);
    border-radius: 24px; background: none; font-weight: 600; line-height: 18px; text-align: start;
  }
  .at { flex: 1; }
  .i.small { width: 12px; height: 12px; }
  .round { display: grid; place-items: center; width: 34.6667px; height: 34.6667px; padding: 0; border: 1px solid; border-radius: 24px; background: none; }
  .select:hover, .select[aria-expanded='true'], .round:hover, .new:hover, .btn.drop:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .select:active, .round:active, .new:active, .btn.drop:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .tree { box-sizing: border-box; height: 183.3333px; margin-top: 4px; border: 1px solid var(--link-box-border); border-radius: 8px; overflow: hidden; }
  .tree button { display: flex; align-items: center; width: 100%; height: 24px; padding: 0 2px; border: 0; border-radius: 0; background: none; line-height: 18px; }
  .tree .i { margin-right: 4px; opacity: .74; }
  .tree [aria-selected='true'] { background: var(--accent); color: #fff; }
  .tree [aria-selected='true']:focus { outline: 2px dotted #f3d982; outline-offset: -2px; }
  .twisty { width: 13.3px; height: 13.3px; margin: 3px 4.7px 0 4px; background: currentColor; mask: var(--i) center / contain no-repeat; }
  .new { height: 34px; margin-top: 4px; padding: 1px 16px 0; border: 1px solid; border-radius: 24px; background: none; font-size: 13.2px; font-weight: 600; line-height: 18px; }
  .check { display: flex; align-items: center; width: fit-content; margin: 4px 16px 12px; line-height: 20px; }
  .check span { opacity: .7; }
  .check input {
    flex: none; box-sizing: border-box; width: 16px; height: 16px; margin: 0 7.3333px 0 0; appearance: none;
    border: 1px solid var(--check-border); border-radius: 4px; background: var(--check-bg);
  }
  .check input:checked { border-color: var(--accent); background: var(--accent); }
  .check input:checked::before { content: ''; display: block; width: 16px; height: 16px; margin: -1px; background: #fff; clip-path: var(--tick); }
  .foot { display: flex; justify-content: flex-end; gap: 7.3333px; padding: 7.3333px 14.6667px 14.6667px; }
  .btn.drop { padding: 0 14.6667px; border: 1px solid; background: none; color: inherit; }
</style>
