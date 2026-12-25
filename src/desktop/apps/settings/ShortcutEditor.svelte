<svelte:options css="injected" />

<script lang="ts">
  // The Set Shortcut window: cc-keyboard-shortcut-editor.blp and .c. With no item it makes a new custom shortcut.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { comboOf } from '../../system/shortcuts';
  import Dialog from '../adw/Dialog.svelte';
  import Entry from '../adw/Entry.svelte';
  import { icon } from '../icons';
  import drawing from './art/enter-keyboard-shortcut.svg?url';
  import KeyCaps from './KeyCaps.svelte';
  import { addCustom, assign, clash, isValid, keysOf, labelOf, reset, titleOf, type Shortcut } from './keybindings';

  let { item, onclose }: { item: Shortcut | null; onclose: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const id = item?.id ?? null;
  const own = prefs.customKeys.find((c) => c.id === id);
  const custom = !id || !!own;
  let combo = $state((id && keysOf(prefs, id)[0]) || '');
  let name = $state(own?.name ?? '');
  let command = $state(own?.command ?? '');
  /** Waiting for a key, with the answer to a wrong one: a custom shortcut's window then offers Cancel. */
  let waiting = $state(!custom);
  let wrong = $state(false);

  const other = $derived(combo && clash(prefs, id, combo));
  const taken = $derived(other ? titleOf(prefs, other) : '');
  const changed = $derived(!!id && !custom && keysOf(prefs, id).join() !== keysOf(reset(prefs, id), id).join());
  const complete = $derived(!custom || (!!name && !!command));
  const accept = $derived(other ? 'Replace' : id ? 'Set' : 'Add');
  /** An old custom shortcut has nothing to accept: closing keeps what was typed. Only its new key can clash. */
  const plain = $derived(waiting ? !(custom && wrong) : !!own && !(other && combo !== own.key));

  function save() {
    if (!id) updatePrefs(addCustom(prefs, name, command, combo));
    else {
      const named = own ? { ...prefs, customKeys: prefs.customKeys.map((c) => (c.id === id ? { ...c, name, command } : c)) } : prefs;
      const { keys, customKeys } = assign(named, id, combo);
      updatePrefs({ keys, customKeys });
    }
    onclose();
  }
  const close = () => (own && plain ? save() : onclose());
  const remove = () => (updatePrefs({ customKeys: prefs.customKeys.filter((c) => c.id !== id) }), onclose());
  function restore() {
    const { keys, customKeys } = reset(prefs, id!);
    updatePrefs({ keys, customKeys });
    combo = keysOf(prefs, id!)[0] ?? '';
  }

  /** Every key goes to the editor while it waits (gdk_toplevel_inhibit_system_shortcuts). */
  function onkeydowncapture(e: KeyboardEvent) {
    if (!waiting) return;
    e.preventDefault();
    e.stopPropagation();
    const pressed = comboOf(e);
    if (pressed === ' Escape') return onclose();
    const empty = pressed === ' Backspace';
    wrong = !empty && (['Control', 'Shift', 'Alt', 'Meta', 'OS', 'AltGraph', 'CapsLock', 'NumLock', 'Fn'].includes(e.key) || !isValid(pressed));
    if (wrong) return;
    combo = empty ? '' : pressed;
    waiting = false;
  }
</script>

<svelte:window {onkeydowncapture} />

{#snippet start()}
  {#if plain}<button class="adw-button text destructive same" onclick={remove}>Remove</button>{:else}<button class="adw-button text same" onclick={onclose}>Cancel</button>{/if}
{/snippet}
{#snippet end()}{#if !waiting}<button class="adw-button text suggested same" disabled={!complete} onclick={save}>{accept}</button>{/if}{/snippet}
{#snippet conflict()}{#if other}<p class="conflict"><b>{labelOf(combo)}</b> is already being used for {taken}. If you replace it, {taken} will be disabled</p>{/if}{/snippet}

<Dialog
  title={!custom ? 'Set Shortcut' : id ? 'Set Custom Shortcut' : 'Add Custom Shortcut'}
  width={400}
  height={300}
  start={plain && (waiting || !own) ? undefined : start}
  end={plain ? undefined : end}
  onclose={close}
>
  <!-- Nothing has the focus at first, and Tab goes to the first entry. -->
  <div class="content" tabindex="-1" data-first data-grabs-keys={waiting || undefined}>
    {#if waiting}
      <p class="top">{#if item}Enter new shortcut to change <b>{item.title}</b>{:else}Enter the new shortcut{/if}</p>
      <div class="edit">
        <img src={drawing} alt="" width="256" height="72" draggable="false" />
        <p class="dim hint">Press Esc to cancel or Backspace to disable the keyboard shortcut</p>
      </div>
    {:else if custom}
      <div class="grid">
        <span>Name</span><Entry label="Name" bind:value={name} />
        <span>Command</span><Entry label="Command" bind:value={command} />
        <span>Shortcut</span>
        {#if combo}
          <span class="set">
            <KeyCaps {combo} />
            <button class="adw-button flat image" aria-label="Reset" onclick={() => (combo = '')}><span class="sym" style:--icon={`url(${icon('edit-clear-symbolic')})`}></span></button>
          </span>
        {:else}
          <button class="adw-button text" onclick={() => ([waiting, wrong] = [true, false])}>Set Shortcut…</button>
        {/if}
        {@render conflict()}
      </div>
    {:else}
      <p class="top">Enter new shortcut to change <b>{item!.title}</b></p>
      <div class="standard">
        <KeyCaps {combo} />
        {#if changed}
          <button class="adw-button flat image" aria-label="Reset Shortcut" title="Reset Shortcut" onclick={restore}><span class="sym" style:--icon={`url(${icon('edit-clear-symbolic')})`}></span></button>
        {/if}
      </div>
      {@render conflict()}
    {/if}
  </div>
</Dialog>

<style>
  .same { min-width: 89px; padding-inline: 0; } /* one GtkSizeGroup: as wide as Replace */
  .content { flex: 1; display: flex; flex-direction: column; gap: 18px; margin: 12px; outline: none; }
  p { margin: 0; line-height: 17.67px; } /* Pango's */
  .top { text-align: center; }
  .edit { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
  .edit img { margin-block: 17px; } /* a GtkPicture asks for the height its full width would need */
  .hint { width: 100%; padding-left: 4px; }
  .dim { opacity: .55; }
  .standard { position: relative; }
  .standard button { position: absolute; right: 0; top: 50%; translate: 0 -50%; }
  .grid { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 12px; }
  .grid > span:not(.set) { text-align: right; }
  .set { display: flex; justify-content: space-between; align-items: stretch; height: 34px; }
  .conflict { margin-right: -3px; } /* the browser's letters are a little wider than Pango's */
  .grid .conflict { grid-column: 1 / -1; }
</style>
