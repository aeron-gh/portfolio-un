<svelte:options css="injected" />

<script lang="ts">
  // Add and Edit Bookmark…, Add and Edit Folder… (places/bookmarkProperties.xhtml): a window inside Firefox's own
  import { onMount, tick } from 'svelte';
  import { addDir, end, isDir, type Edit } from './folders.svelte';
  import down from './icons/arrow-down.svg?url';
  import hollow from './icons/bookmark-hollow.svg?url';
  import globe from './icons/defaultFavicon.svg?url';
  import { modalKeys } from './modal';
  import { iconOf, marks } from './session.svelte';
  import { fixup, isSearch } from './url';

  let { edit, onclose }: { edit: Edit; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const { dir, item, spot = end('toolbar') } = edit;
  const old = item && !isDir(item) ? item : null;
  const heading = `${item ? 'Edit' : 'Add'} bookmark${dir ? ' folder' : ''}`;
  let title = $state(item?.title ?? (dir ? 'New Folder' : 'New Bookmark'));
  let url = $state(old?.url ?? '');
  let box = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  const to = $derived(url.trim() ? fixup(url) : null);
  const good = $derived(dir || (!!to && !isSearch(to)));

  function save(): void {
    if (!good) return;
    if (old) Object.assign(old, { title, url: to!, icon: old.url === to ? old.icon : iconOf(to!) });
    else if (item) item.title = title;
    else if (dir) addDir(title, spot);
    else marks.unshift({ title, url: to!, icon: iconOf(to!), ...spot });
    onclose();
  }
  const keys = modalKeys(() => box!, () => onclose());
  function onkeydown(e: KeyboardEvent): void {
    keys(e);
    if (e.key === 'Enter' && (e.target as Element).matches('input')) save();
    e.stopPropagation(); // the window under it hears nothing
  }
  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    field!.select();
    return () => void tick().then(() => before?.isConnected && before.focus({ preventScroll: true }));
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="over" {onkeydown} oncontextmenu={(e) => (e.preventDefault(), e.stopPropagation())}>
  <div class="dialog" role="dialog" tabindex="-1" aria-modal="true" aria-label={heading} bind:this={box}>
    <h1>{#if old?.icon}<img src={old.icon} alt="" />{:else}<span class="i" style:--i="url({old ? globe : hollow})"></span>{/if}{heading}</h1>
    <label><u>N</u>ame<input type="text" spellcheck="false" bind:this={field} bind:value={title} /></label>
    {#if !dir}
      <label><u>U</u>RL<input type="text" spellcheck="false" bind:value={url} /></label>
      <!-- ponytail: tags and keywords are not kept -->
      <div class="tags">
        <label><u>T</u>ags<input type="text" placeholder="Separate tags with commas" /></label>
        <button class="round" title="Show all tags" aria-label="Show all tags"><span class="i" style:--i="url({down})"></span></button>
      </div>
      <p>Use tags to organize and search for bookmarks from the address bar</p>
      <label><u>K</u>eyword<input type="text" /></label>
      <p>Use a single keyword to open bookmarks directly from the address bar</p>
    {/if}
    <div class="foot"><button class="btn" onclick={onclose}>Cancel</button><button class="btn save" disabled={!good} onclick={save}>Save</button></div>
  </div>
</div>

<style>
  .over { position: absolute; inset: 0; z-index: 5; overflow: auto; background: rgb(0 0 0 / .5); }
  .dialog {
    --violet: #764edd; --violet-hover: #6034cd; --edge: #b7b6ba;
    position: absolute; top: 108.6667px; left: max(0px, 50% - 294.3333px); box-sizing: border-box; width: 589px; max-width: 100%; padding: 16px 16.3333px 16px 16px;
    border: 1px solid rgb(0 0 0 / .14); border-radius: 24px; outline: none; background: #f7f6fb; color: #180e30; box-shadow: 0 0 4px rgb(0 0 0 / .2); background-clip: padding-box;
  }
  :global(.dark) .dialog { --violet: #b89cff; --violet-hover: #cfbcff; --edge: #949297; border-color: rgb(255 255 255 / .24); background: #131215; background-clip: padding-box; color: #f2f0f8; }
  h1 { display: flex; align-items: center; gap: 4px; margin: 0 0 18px; font-size: inherit; font-weight: 600; line-height: 18px; }
  img, .i { flex: none; width: 16px; height: 16px; }
  .i { display: block; background: currentColor; mask: var(--i) center / contain no-repeat; }
  label { display: block; line-height: 18px; }
  label + label, .tags { margin-top: 18.3333px; }
  input {
    display: block; box-sizing: border-box; width: 100%; height: 34.6667px; margin-top: 4px; padding: 7.3333px; border: 1px solid var(--edge);
    border-radius: 12px; outline: none; background: light-dark(#fff, #252428); color: inherit; font: inherit;
  }
  input:focus { border-color: transparent; outline: 2px solid var(--violet); outline-offset: -1px; }
  input::selection { background: var(--accent); color: #fff; }
  input::placeholder { color: inherit; opacity: .54; }
  .tags { display: flex; align-items: flex-end; gap: 16px; }
  .tags label { flex: 1; }
  .round { display: grid; place-items: center; width: 34.6667px; height: 34.6667px; padding: 0; border: 1px solid var(--violet); border-radius: 50%; background: none; }
  p { margin: 4.6667px 0 -.6667px 4px; font-size: 13.2px; line-height: 17px; opacity: .69; }
  p + label { margin-top: 21.3333px; }
  .foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 21.6667px; }
  label + .foot { margin-top: 18.6667px; }
  .btn { height: 32px; padding: 0 14.6667px; border: 1px solid var(--violet); border-radius: 16px; background: none; color: light-dark(#161423, #fcfbff); font-weight: 600; }
  .save { background: var(--violet); color: light-dark(#fff, #161423); }
  .round:hover, .btn:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .save:hover { border-color: var(--violet-hover); background: var(--violet-hover); }
  .save:disabled { border-color: transparent; background: light-dark(#75669f, #9788c1); opacity: .5; }
</style>
