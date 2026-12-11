<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu from '../adw/PopoverMenu.svelte';
  import type { Choice, Filter } from './chooser';
  import { fit } from './fit';
  import { sym } from './icons';
  import { nameEnd } from './names';

  // nautilus-file-chooser.blp bottom_toolbar, in its wide and narrow (682px and less) layouts.
  let {
    narrow, filters, filter = $bindable(), choices = $bindable(), saving, name = $bindable(), suggested, warning, label, replace, disabled,
    onaccept, onundo, tools,
  }: {
    narrow: boolean;
    filters: Filter[];
    filter: number;
    choices: Choice[];
    /** Save mode: the name widget shows. */
    saving: boolean;
    name: string;
    /** The app's suggested name, which the undo button brings back. */
    suggested: string | undefined;
    warning: boolean;
    label: string;
    /** will-overwrite: the button turns destructive and says Replace. */
    replace: boolean;
    disabled: boolean;
    onaccept: () => void;
    onundo: () => void;
    /** Narrow only: the window's own buttons, which move down into the bar. */
    tools: { start: Snippet; newFolder?: Snippet; end: Snippet };
  } = $props();

  let editing = $state(false);
  let entry = $state<HTMLInputElement>();
  let open = $state<{ kind: 'filter' | 'choices'; anchor: HTMLElement } | null>(null);

  /** open_filename_entry: the name selected up to its extension. */
  export async function edit() {
    editing = true;
    await tick();
    entry?.focus();
    entry?.setSelectionRange(0, nameEnd(name));
  }

  /** on_filename_entry_focus_leave: back to the button, unless the whole window lost focus. */
  function leave(e: FocusEvent) {
    const to = e.relatedTarget as Node | null;
    if (to && entry?.closest('.window')?.contains(to)) editing = false;
  }

  // x-nautilus-is-read-only: every OpenFile request has it, and GtkFileDialog drops the answer.
  let readOnly = $state(false);
  const choiceSections = $derived([
    [
      ...(saving ? [] : [{ label: 'Open Read-Only', checked: readOnly, onactivate: () => (readOnly = !readOnly) }]),
      ...choices.map((c) => ({
        label: c.label,
        submenu: [c.options.map((o) => ({ label: o.label, radio: true, checked: c.selected === o.id, onactivate: () => (c.selected = o.id) }))],
      })),
    ],
  ]);
</script>

{#snippet filterDropdown()}
  {#if filters.length}
    <button
      class="adw-button flat dropdown"
      class:narrow
      title="Visible Files Filter"
      aria-haspopup="listbox"
      aria-expanded={open?.kind === 'filter'}
      onclick={(e) => (open = { kind: 'filter', anchor: e.currentTarget })}
    >
      {#if narrow}
        <!-- builder_list_item_image: just the funnel, and no arrow -->
        <span class="sym" style:--icon={`url(${sym('funnel-outline-symbolic')})`}></span>
      {:else}
        <!-- width-chars: up to 12 characters, cut in the middle beyond them -->
        <span class="filter-name" style:min-width="{Math.min(filters[filter].name.length, 12)}ch" use:fit={{ text: filters[filter].name, lines: 1 }}></span>
        <span class="sym" style:--icon={`url(${sym('pan-down-symbolic')})`}></span>
      {/if}
    </button>
  {/if}
{/snippet}

{#snippet choicesButton()}
  {#if !saving || choices.length}
    <button
      class="adw-button flat image"
      title="Show Options"
      aria-label="Show Options"
      aria-haspopup="menu"
      aria-expanded={open?.kind === 'choices'}
      onclick={(e) => (open = { kind: 'choices', anchor: e.currentTarget })}
    >
      <span class="sym" style:--icon={`url(${sym('nautilus-file-chooser-options-symbolic')})`}></span>
    </button>
  {/if}
{/snippet}

{#snippet acceptButton()}
  <button class="adw-button pill accept" class:suggested={!replace} class:destructive={replace} {disabled} onclick={onaccept}>
    {replace ? 'Replace' : label}
  </button>
{/snippet}

{#snippet nameWidget()}
  <!-- A homogeneous GtkStack: as wide as the wider of the two pages. -->
  <div class="name">
    <div class="name-button" class:hidden={editing}>
      <button class="adw-button" title="Edit File Name" tabindex={editing ? -1 : 0} onclick={edit}>
        <span class="side"></span>
        <span class="label">
          <span class="sizer" aria-hidden="true">{name}</span>
          <span class="shown" use:fit={{ text: name, lines: 1 }}></span>
        </span>
        <span class="side edit"><span class="sym" style:--icon={`url(${sym('document-edit-symbolic')})`}></span></span>
      </button>
      {#if suggested !== undefined && name !== suggested}
        <button class="adw-button flat image undo" title="Reset File Name" aria-label="Reset File Name" tabindex={editing ? -1 : 0} onclick={onundo}>
          <span class="sym" style:--icon={`url(${sym('edit-undo-symbolic')})`}></span>
        </button>
      {/if}
    </div>
    <input
      bind:this={entry}
      bind:value={name}
      class="entry"
      class:hidden={!editing}
      class:warning
      title="File Name"
      aria-label="File Name"
      tabindex={editing ? 0 : -1}
      spellcheck="false"
      onfocusout={leave}
      onkeydown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!disabled) onaccept(); // activates-default
      }}
    />
  </div>
{/snippet}

{#if narrow}
  <div class="bar narrow">
    {#if saving}<div class="toolbar name-row">{@render nameWidget()}</div>{/if}
    <div class="center-box">
      <div class="toolbar start">{@render tools.start()}{@render filterDropdown()}</div>
      {@render acceptButton()}
      <div class="toolbar end">{@render tools.newFolder?.()}{@render choicesButton()}{@render tools.end()}</div>
    </div>
  </div>
{:else}
  <div class="bar center-box">
    <div class="toolbar start">{@render filterDropdown()}</div>
    {#if saving}{@render nameWidget()}{:else}<span></span>{/if}
    <div class="toolbar end">{@render choicesButton()}{@render acceptButton()}</div>
  </div>
{/if}

{#if open}
  {#key open}
    {#if open.kind === 'filter'}
      <Popover anchor={open.anchor} label="Visible Files Filter" menu arrow={false} align="start" onclose={() => (open = null)}>
        <!-- As wide as its button at least (gtk_drop_down), with a tick on the chosen row. -->
        <div class="list" role="listbox" aria-label="Visible Files Filter" style:min-width="{open.anchor.offsetWidth}px">
          {#each filters as f, i (f.name)}
            <button
              class="row"
              role="option"
              aria-selected={i === filter}
              onclick={() => {
                filter = i;
                open = null;
              }}
            >
              <span>{f.name}</span>
              <span class="sym tick" class:on={i === filter} style:--icon={`url(${sym('object-select-symbolic')})`}></span>
            </button>
          {/each}
        </div>
      </Popover>
    {:else}
      <Popover anchor={open.anchor} label="Show Options" menu onclose={() => (open = null)}>
        <PopoverMenu sections={choiceSections} onclose={() => (open = null)} />
      </Popover>
    {/if}
  {/key}
{/if}

<style>
  /* GtkCenterBox: the middle stays centred until a side needs its room. */
  .center-box { display: grid; grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr); align-items: center; }
  .narrow { display: flex; flex-direction: column; }
  /* .toolbar: 6px all round and between (the name's own row has no bottom padding). */
  .toolbar { display: flex; align-items: center; gap: 6px; padding: 6px; }
  .start { justify-self: start; }
  .end { justify-self: end; }
  .name-row { padding-bottom: 0; }
  .name-row .name { flex: 1; }
  .sym { width: 16px; height: 16px; background: currentColor; mask: var(--icon) center / 16px no-repeat; }

  /* .flat-dropdown: flat until hovered or open, with 6px between the label and the arrow. */
  .dropdown { gap: 6px; }
  .dropdown.narrow { min-width: 36px; }
  .filter-name { white-space: pre; overflow: hidden; }

  /* accept_button: 6px round a pill. */
  .accept { margin: 6px; }

  /* The two pages share one cell, so each is as wide as the wider. */
  .name { display: grid; min-width: 0; }
  .name > * { grid-area: 1 / 1; min-width: 0; }
  .hidden { visibility: hidden; }
  .name-button { position: relative; display: grid; }
  /* A CenterBox: the start bin and the edit icon share a size group with the 34px undo button. */
  .name-button > .adw-button { grid-auto-columns: 34px minmax(0, 1fr) 34px; gap: 0; min-width: 0; }
  .side { width: 34px; }
  .edit { display: grid; place-items: center; padding-left: 12px; }
  .label { display: grid; justify-self: stretch; min-width: 0; overflow: hidden; }
  .label > * { grid-area: 1 / 1; white-space: pre; text-align: center; }
  /* The full name holds the label open, plus 1px as fit's width is rounded down. */
  .sizer { visibility: hidden; height: 0; padding-right: 1px; }
  .undo { position: absolute; inset: 0 auto 0 0; }
  /* filename_entry max-width-chars 30: 1ch is CSS's nearest to Pango's average character. */
  .entry {
    width: 30ch; max-width: 100%; min-height: 34px; padding: 0 9px; border: 0; border-radius: 9px; color: inherit; font: inherit;
    background: color-mix(in srgb, currentColor 10%, transparent); outline: 0 solid transparent;
  }
  .name-row .entry { width: auto; }
  .entry:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  /* .warning: the warning colour takes the accent's place, the focus ring's too. */
  .entry.warning { color: var(--adw-warning); }
  .entry.warning:focus { outline-color: color-mix(in srgb, var(--adw-warning) 50%, transparent); }

  /* libadwaita popover.menu scrolledwindow > listview, and its rows. */
  .list { display: flex; flex-direction: column; padding: 6px 0; }
  .row {
    display: flex; align-items: center; gap: 6px; margin: 0 6px; padding: 9px 12px; border: 0; border-radius: 9px;
    background: none; color: inherit; font: inherit; text-align: start;
  }
  .row > span:first-child { flex: 1; }
  .row:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .row:active { background: color-mix(in srgb, currentColor 16%, transparent); }
  .tick { opacity: 0; }
  .tick.on { opacity: 1; }
</style>
