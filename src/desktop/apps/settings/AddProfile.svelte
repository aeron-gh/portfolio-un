<svelte:options css="injected" />

<script lang="ts">
  // The window that adds a color profile: dialog_assign in cc-color-panel.ui.
  import { HOME } from '../../fs/vfs';
  import { choose } from '../../shell/file-chooser';
  import { useWindow } from '../../wm/window-context';
  import Dialog from '../adw/Dialog.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import { icon } from '../icons';
  import warning from './art/dialog-warning-symbolic.svg?url';
  import { listed, PROFILES } from './color';

  let { taken, ready, onchoose, onadd, onclose }: {
    /** The ones the screen has already. */
    taken: string[];
    /** Add is on, though nothing is chosen: a row was chosen the last time. */
    ready: boolean;
    onchoose: () => void;
    onadd: (id: string) => void;
    onclose: () => void;
  } = $props();
  const w = useWindow();
  const ids = $derived(Object.keys(PROFILES).filter((id) => !taken.includes(id)));
  let chosen = $state<string | null>(null);
  let scroller = $state<HTMLElement>();

  function pick(id: string) {
    chosen = id;
    onchoose();
  }
  /** Cancel closes this window too. No file here is a profile, so a chosen one changes nothing. */
  async function browse() {
    const filters = [{ name: 'Supported ICC profiles', mime: 'application/vnd.iccprofile' }, { name: 'All files', mime: null }];
    if (!(await choose(w.win.id, { mode: 'open-file', title: 'Select ICC Profile File', accept: 'Import', filters, folder: HOME }))) onclose();
  }
  function onkeydown(e: KeyboardEvent) {
    const to = { ArrowUp: 'previousElementSibling', ArrowDown: 'nextElementSibling' }[e.key] as 'nextElementSibling' | undefined;
    if (!to) return;
    e.preventDefault();
    const next = (e.currentTarget as Element)[to] as HTMLElement | null;
    next?.focus();
    if (next) pick(next.dataset.id!);
  }
</script>

{#snippet start()}<button class="adw-button text" onclick={browse}>Import File…</button>{/snippet}
{#snippet end()}
  <button class="adw-button text suggested" disabled={!ready && !chosen} onclick={() => (chosen ? onadd(chosen) : onclose())}>Add</button>
{/snippet}

<Dialog title="Add Profile" width={465} raised {start} {end} closes {onclose}>
  <div class="body">
    <div class="list" role="listbox" aria-label="Profiles" bind:this={scroller} {@attach (el) => { el.scrollTop = el.scrollHeight; }}>
      {#each ids as id (id)}
        <button class="item" class:chosen={chosen === id} role="option" aria-selected={chosen === id} data-takes-focus data-id={id} onclick={() => pick(id)} ondblclick={() => onadd(id)} {onkeydown}>
          <span class="mark">{#if PROFILES[id].faulty}<span class="sym" style:--icon={`url(${warning})`}></span>{/if}</span>{listed(id)}
        </button>
      {/each}
    </div>
    <Scrollbar target={scroller} />
  </div>
  {#if chosen && PROFILES[chosen].faulty}<p>Problems detected. The profile may not work correctly. <button class="link">Show details.</button></p>{/if}
</Dialog>

<style>
  .body { position: relative; flex: none; height: 300px; display: flex; background: var(--view-bg); color: var(--view-fg); }
  .list { flex: 1; min-width: 0; overflow: hidden auto; scrollbar-width: none; }
  .item { display: flex; align-items: center; gap: 6px; width: 100%; height: 22px; padding: 2px; text-align: left; outline: none; white-space: nowrap; }
  .item.chosen { background: color-mix(in srgb, var(--accent) 25%, transparent); }
  :global(:root[data-focus-ring]) .item:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .mark { flex: none; width: 16px; height: 16px; }
  p { margin: 12px 6px 6px; line-height: 18px; letter-spacing: -.07px; white-space: nowrap; } /* one line, as GTK's narrower letters */
  .link { color: var(--adw-link); text-decoration: underline; text-underline-offset: 2px; }
</style>
