<svelte:options css="injected" />

<script lang="ts">
  // What a New Tab shortcut opens: its menu, the Add and Edit window, and the delete question
  import { onMount, tick } from 'svelte';
  import { launch } from '../../wm/wm.svelte';
  import close from './icons/close.svg?url';
  import del from './icons/modal-delete.svg?url';
  import { cleanUrl, pinned, shortHost, validUrl } from './links';
  import Panel, { rows } from './Panel.svelte';
  import { history, top, type Open } from './session.svelte';

  let { open = $bindable(), page }: { open: Open | null; page: HTMLElement } = $props();
  // svelte-ignore state_referenced_locally
  const { what, at, anchor } = open!;
  const site = top.links[at];
  let title = $state(site?.title ?? '');
  let url = $state(site?.url ?? '');
  let wrong = $state(false);
  let titleField = $state<HTMLInputElement>();
  let urlField = $state<HTMLInputElement>();
  let box = $state<HTMLElement>();

  const shut = () => (open = null);
  const show = (next: Open) => () => (open = next);
  const remove = () => void top.links.splice(at, 1); // never visited, so an unpinned shortcut is gone too

  function save(): void {
    if (!validUrl(url)) {
      wrong = true;
      return urlField!.focus();
    }
    const to = cleanUrl(url);
    const end = at === top.links.length;
    top.links = pinned(top.links, { title: title || shortHost(to), url: to }, Math.max(at, 0), !!site);
    const room = top.rows * 8;
    if (top.links.length > room && !site) {
      if (end) top.rows = Math.min(top.rows + 1, 4);
      else top.links.splice(room, 1); // the last one shown is pushed out
    }
    shut();
  }
  function clear(): void {
    url = '';
    wrong = false;
    box!.focus(); // the button goes away, and the window must still hear Escape
  }
  function forget(): void {
    const i = history.findIndex((v) => v.url === site.url);
    if (i >= 0) history.splice(i, 1);
    shut();
  }

  onMount(() => {
    if (what === 'menu') return;
    const before = document.activeElement as HTMLElement | null;
    if (titleField) {
      titleField.focus();
      titleField.setSelectionRange(title.length, title.length);
    } else box!.querySelector('button')!.focus();
    return () => void tick().then(() => before?.isConnected && before.focus({ preventScroll: true }));
  });
  // A modal window: Escape or a press beside it closes it, and Tab stays inside.
  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return shut();
    }
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey) return;
    const all = [...box!.querySelectorAll<HTMLElement>('input, button')];
    const to = e.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement !== to && !(e.shiftKey && document.activeElement === box)) return;
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0])!.focus();
  }
</script>

{#snippet menu()}
  {@render rows([
    { label: 'Unpin', run: remove },
    { label: 'Edit', run: show({ what: 'form', at }) },
    { label: 'Add New Shortcut', run: show({ what: 'form', at: -1 }) },
    'sep',
    { label: 'Open in a New Window', run: () => void launch('firefox', { url: site.url }) },
    { label: 'Open in a New Private Window' },
    'sep',
    { label: 'Dismiss', run: remove },
    { label: 'Delete from History', run: show({ what: 'delete', at }) },
  ], shut)}
{/snippet}

{#if what === 'menu'}
  <Panel anchor={anchor!} {page} start onclose={shut} views={{ main: { body: menu } }} />
{:else}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="overlay" onclick={(e) => e.target === e.currentTarget && shut()} {onkeydown}>
    {#if what === 'form'}
      <div class="dialog" role="dialog" tabindex="-1" aria-modal="true" aria-label="{site ? 'Edit' : 'New'} Shortcut" bind:this={box}>
        <h3>{site ? 'Edit' : 'New'} Shortcut</h3>
        <div class="fields">
          <div class="inputs">
            <label>Title<span class="field"><input type="text" placeholder="Enter a title" bind:value={title} bind:this={titleField} /></span></label>
            <label>URL<span class="field" class:wrong>
              <input class="url" type="text" placeholder="Type or paste a URL" aria-invalid={wrong} bind:value={url} bind:this={urlField} oninput={() => (wrong = false)} />
              {#if url}<button class="clear" aria-label="Clear text" style:--i="url({close})" onclick={clear}></button>{/if}
              {#if wrong}<span class="tip" role="alert">Valid URL required</span>{/if}
            </span></label>
          </div>
          <div class="preview"><span class="tile"></span><span class="name" class:linked={site}>{title}</span></div>
        </div>
        <div class="foot">
          <button class="image">Use a custom image</button>
          <button class="btn" onclick={shut}>Cancel</button>
          <button class="btn primary" onclick={save}>{site ? 'Save' : 'Add'}</button>
        </div>
      </div>
    {:else}
      <div class="dialog ask" role="dialog" tabindex="-1" aria-modal="true" aria-label="Delete from History" bind:this={box}>
        <div class="message">
          <span class="icon" style:--i="url({del})"></span>
          <span><p>Are you sure you want to delete every instance of this page from your history?</p><p>This action cannot be undone.</p></span>
        </div>
        <div class="foot">
          <button class="btn ghost" onclick={shut}>Cancel</button>
          <button class="btn danger" onclick={forget}>Delete from History</button>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .overlay {
    --edge-color: #b7b6ba; --edge-input: #817f84; --red: #c52d4f; --red-hover: #961e3d;
    position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; padding-top: 1px; overflow: auto; container-type: inline-size;
    background: color-mix(in srgb, var(--bg) 85%, transparent); font: 15px/18px var(--font);
  }
  :global(.dark) .overlay { --edge-color: #949297; --edge-input: #949297; --red: #ff8998; --red-hover: #ffb6bf; }
  .dialog {
    box-sizing: border-box; width: 520px; max-width: calc(100% - 36px); padding: 22.5px; border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--text) 24%, transparent); background: var(--box); color: var(--text);
    box-shadow: 0 .375px 1.5px var(--near), 0 3px 12px var(--far); outline: none;
  }
  h3 { margin: 0 0 15px; font-size: inherit; font-weight: 700; }
  .fields { display: flex; }
  .inputs { width: 100%; }
  label, .field { display: block; }
  .field { position: relative; padding: 7.5px 0; }
  input {
    display: block; box-sizing: border-box; width: 100%; max-width: 368px; height: 32px; padding: 0 7.5px; border: 1px solid var(--edge-input);
    border-radius: 12px; background: var(--box); color: inherit; font: inherit;
  }
  input::placeholder { color: inherit; opacity: .54; }
  input:focus-visible { outline: 2px solid var(--accent); }
  .url { padding-right: 30px; }
  .wrong input { border-color: light-dark(#c52d4f, #ffb6bf); }
  .clear { position: absolute; top: 50%; right: 7.5px; width: 24px; height: 24px; padding: 4px; border: 0; border-radius: 50%; background: none; color: #161423; transform: translateY(-50%); }
  .clear::before { content: ''; display: block; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / contain no-repeat; }
  :global(.dark) .clear { color: #fcfbff; }
  .clear:hover, .ghost:hover { background: var(--hover); }
  .clear:active, .ghost:active { background: var(--press); }
  .tip { position: absolute; z-index: 1; top: 30px; left: 1.875px; padding: 3.75px 11.25px; border-radius: 8px; background: #961e3d; color: #fff; animation: tip 450ms; }
  .tip::before { content: ''; position: absolute; z-index: -1; top: -7.5px; left: 11.25px; width: 16px; height: 16px; background: inherit; transform: rotate(45deg); }
  @keyframes tip { from { opacity: 0; transform: translateY(15px); } }
  .preview { flex: none; display: grid; grid-template-rows: 75px auto; justify-items: center; width: 75px; margin: 15px 0 0 30px; }
  .tile { align-self: end; box-sizing: border-box; width: 64px; height: 64px; border: 1px solid var(--edge-color); border-radius: 12px; box-shadow: 0 .25px .75px var(--near), 0 2px 6px var(--far); }
  .name { box-sizing: border-box; width: 75px; height: 43.5px; padding-top: 7.5px; overflow: hidden; font-size: 14.6667px; text-align: center; word-break: break-word; user-select: none; }
  .linked { text-decoration: underline; }
  .foot { display: flex; align-items: center; justify-content: flex-end; gap: 7.5px; margin-top: 22.5px; }
  .image { margin-right: auto; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; }
  .image:hover { color: var(--accent-hover); text-decoration: none; }
  .btn { height: 32px; padding: 0 15px; border: 1px solid var(--accent); border-radius: 16px; background: none; color: light-dark(#161423, #fcfbff); font: inherit; font-weight: 600; white-space: nowrap; }
  .btn:hover { background: var(--hover); }
  .btn:active { background: var(--press); }
  .btn.primary { background: var(--accent); color: var(--on-accent); }
  .btn.primary:hover { border-color: var(--accent-hover); background: var(--accent-hover); }
  .btn.ghost, .btn.danger { border-color: transparent; }
  .btn.danger { background: var(--red); color: var(--on-accent); }
  .btn.danger:hover { background: var(--red-hover); }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .ask { width: 400px; padding: 15px; }
  .message { display: flex; }
  .icon { flex: none; width: 32px; height: 32px; margin-right: 15px; background: light-dark(#252428, #fcfbff); mask: var(--i) center / contain no-repeat; }
  p { margin: 0 0 15px; }
  p:first-child { font-weight: 600; }
  .ask .foot { margin-top: 15px; }
  @container (width < 610px) { .fields { flex-direction: column; } .preview { margin-left: 0; } }
  @media (prefers-reduced-motion: reduce) { .tip { animation: none; } }
</style>
