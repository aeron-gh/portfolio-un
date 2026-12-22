<svelte:options css="injected" />

<script lang="ts" module>
  import { addDir, dirOf, end, inside, isDir, look, ROOTS } from './folders.svelte';

  const ALL = Object.keys(ROOTS);
  const RECENT = 7; // editDialog.maxRecentFolders
  const kept = {
    folder: 'toolbar', // browser.bookmarks.defaultLocation
    recent: [] as string[], // bookmarks/lastusedfolders
    editor: true, // editDialog.showForNewBookmarks
    hints: 0, // editDialog.confirmationHintShowCount
  };
</script>

<script lang="ts">
  // The panel under the address bar's star (browser-places.js StarUI, #editBookmarkPanel)
  import { onMount, tick } from 'svelte';
  import folderIcon from './icons/folder.svg?url';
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
  const start = old?.folder ?? (ROOTS[kept.folder] || dirOf(kept.folder) ? kept.folder : 'toolbar');
  let folder = $state(start);
  let recent = $state(kept.recent.filter(dirOf)); // listed under Choose…, with the chosen folder
  let editor = $state(kept.editor);
  let tree = $state(false);
  let list = $state<DOMRect | null>(null);
  let field = $state<HTMLInputElement>();
  let select = $state<HTMLElement>();
  let folders = $state<HTMLElement>();
  const asks = old || kept.editor;
  const place = (id: string) => ({ ...look(id), run: () => put(id) });

  let drop = false; // Cancel, Remove and Escape save nothing. Every other way out does.
  const cancel = () => ((drop = true), onclose());
  function remove(): void {
    if (old) marks.splice(marks.indexOf(old), 1);
    cancel();
  }
  function put(to: string): void {
    if (to !== folder && to === 'toolbar') act.showToolbar();
    folder = to;
    if (!ROOTS[to] && !recent.includes(to)) recent = [...recent.slice(0, RECENT - 1), to];
  }
  put(start);

  // The tree: Firefox's own three, and under each open folder the folders in it.
  let opened: Record<string, boolean> = $state({});
  let naming = $state(''); // the folder whose name is a field
  let typed = $state('');
  const kids = (id: string) => inside(id).filter(isDir);
  type Line = { id: string; depth: number; more: boolean };
  const grow = (id: string, depth: number): Line[] => [{ id, depth, more: !!kids(id).length }, ...(opened[id] ? kids(id).flatMap((d) => grow(d.id, depth + 1)) : [])];
  const lines = $derived(ALL.flatMap((id) => grow(id, 0)));
  const parent = (id: string) => dirOf(id)?.folder;

  /** In the tree the keyboard sits on the chosen folder. */
  function choose(to: string): void {
    put(to);
    void tick().then(() => folders?.querySelector<HTMLElement>('[aria-selected=true]')?.focus());
  }
  function unfold(): void {
    tree = true;
    for (let id = parent(folder); id; id = parent(id)) opened[id] = true;
    choose(folder);
  }
  /** Closing a folder around the chosen one chooses it instead. */
  function toggle(id: string): void {
    opened[id] = !opened[id];
    let at: string | undefined = folder;
    while (at && at !== id) at = parent(at);
    if (at && !opened[id]) choose(id);
  }
  function edit(id: string): void {
    typed = dirOf(id)!.title;
    naming = id;
  }
  function newFolder(): void {
    rename();
    opened[folder] = true;
    put(addDir('New Folder', end(folder)));
    edit(folder);
  }
  function named(field: HTMLInputElement): void {
    field.focus();
    field.select();
  }
  /** Every way out of the field keeps the name, but not Escape. */
  function rename(keep = true): void {
    if (naming && keep) dirOf(naming)!.title = typed;
    naming = '';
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
      rename();
      void tick().then(() => before?.isConnected && before.focus({ preventScroll: true }));
      if (drop) return;
      kept.editor = editor;
      if (folder !== start) kept.folder = folder;
      // The second one keeps its place too (_storeRecentlyUsedFolder).
      if (!ROOTS[folder] && ![0, 1].includes(kept.recent.indexOf(folder))) kept.recent = [folder, ...kept.recent.filter((f) => f !== folder)].slice(0, RECENT);
      if (old) return void Object.assign(old, { title, ...(folder !== old.folder && end(folder)) });
      marks.unshift({ url, title, icon, ...end(folder) });
      if (kept.hints++ < 3) act.saved();
    };
  });
  $effect(() => {
    if (tab.id !== id || tab.url !== url) onclose();
  });
  function onkeydown(e: KeyboardEvent): void {
    stay();
    if (folders?.contains(e.target as Node)) {
      const at = lines.findIndex((l) => l.id === folder);
      const go = naming
        ? { Enter: () => (rename(), choose(folder)) }[e.key]
        : {
            ArrowDown: () => choose(lines[at + 1]?.id ?? folder),
            ArrowUp: () => choose(lines[at - 1]?.id ?? folder),
            ArrowRight: () => (opened[folder] ? lines[at].more && choose(lines[at + 1].id) : toggle(folder)),
            ArrowLeft: () => (opened[folder] ? toggle(folder) : choose(parent(folder) ?? folder)),
            Enter: () => toggle(folder),
          }[e.key];
      if (go) e.preventDefault(), go();
      return;
    }
    if (e.key !== 'Enter' || (e.target as Element).closest('.round, .new, .drop')) return;
    e.preventDefault();
    onclose();
  }
</script>

{#if asks}
  <Panel {anchor} {onclose} onescape={() => (naming ? (rename(false), choose(folder)) : cancel())} width={25} views={{ main: { body, bare: true } }} />
{/if}
{#if list}
  <!-- a menu opens 3px off the pointer, and a select's list right below its button -->
  <Menu
    x={list.left - 3} y={list.bottom - 3} width={list.width} first={ROOTS[folder] ? ALL.indexOf(folder) : ALL.length + (tree ? 1 : 3) + recent.indexOf(folder)} onclose={() => (list = null)}
    items={[...ALL.map(place), ...(tree ? [] : ['sep' as const, { label: 'Choose…', icon: folderIcon, run: unfold }]), ...(recent.length ? ['sep' as const, ...recent.map(place)] : [])]}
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
          <span class="i" style:--i="url({look(folder).icon})"></span><span class="at">{look(folder).label}</span><span class="i small" style:--i="url({down12})"></span>
        </button>
        <button class="round" title={tree ? 'Hide' : 'Show all the bookmarks folders'} aria-expanded={tree} onclick={() => (tree ? (rename(false), (tree = false)) : unfold())}>
          <span class="i" style:--i="url({tree ? up : down})"></span>
        </button>
      </div>
      {#if tree}
        <div class="tree" role="tree" aria-label="Folders" bind:this={folders}>
          {#each lines as { id, depth, more } (id)}
            {@const { label, icon } = look(id)}
            {#if naming === id}
              <div class="node" style:padding-left="{2 + depth * 16}px">
                <span class="twisty"></span><span class="i" style:--i="url({icon})"></span>
                <input class="rename" type="text" aria-label="Folder name" spellcheck="false" bind:value={typed} use:named onblur={() => rename()} />
              </div>
            {:else}
              <button
                class="node" role="treeitem" aria-selected={id === folder} aria-level={depth + 1} aria-expanded={more ? !!opened[id] : undefined} tabindex={id === folder ? 0 : -1}
                style:padding-left="{2 + depth * 16}px" onclick={(e) => ((e.target as Element).matches('.on') ? toggle(id) : choose(id))} ondblclick={() => (dirOf(id) ? edit(id) : toggle(id))}
              >
                <span class="twisty" class:on={more} style:--i="url({opened[id] ? down12 : right})"></span><span class="i" style:--i="url({icon})"></span><span class="label">{label}</span>
              </button>
            {/if}
          {/each}
        </div>
        <button class="new" onclick={newFolder}>New F<u>o</u>lder</button>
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
  :is(.text, .rename)::selection { background: var(--accent); color: #fff; }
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
  .tree { box-sizing: border-box; height: 183.3333px; margin-top: 4px; border: 1px solid var(--link-box-border); border-radius: 8px; overflow: hidden auto; scrollbar-width: none; }
  .node { display: flex; align-items: center; width: 100%; height: 24px; padding: 0 2px; border: 0; border-radius: 0; background: none; line-height: 18px; text-align: start; white-space: nowrap; }
  .tree .i { margin-right: 4px; opacity: .74; }
  .tree [aria-selected='true'] { background: var(--accent); color: #fff; }
  .tree [aria-selected='true']:focus { outline: 2px dotted #f3d982; outline-offset: -2px; }
  .twisty { width: 13.3px; height: 13.3px; margin: 3px 4.7px 0 4px; mask: var(--i) center / contain no-repeat; }
  .twisty.on { background: currentColor; }
  .rename { flex: 1; min-width: 0; margin: -1px 2px 0 -2px; padding: 1px; border: 0; border-radius: 4px; outline: 2px solid var(--accent); background: none; color: inherit; font: inherit; }
  .new { height: 34px; margin-top: 4px; padding: 3px 16px 0; border: 1px solid; border-radius: 24px; background: none; font-size: 13.2px; font-weight: 600; line-height: 18px; }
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
