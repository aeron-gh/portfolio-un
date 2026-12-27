<svelte:options css="injected" />

<script lang="ts">
  // A password with the icon that says who may read it, or that it is asked for: nma-ui-utils.c.
  import CheckButton from '../adw/CheckButton.svelte';
  import Entry from '../adw/Entry.svelte';
  import Popover from '../adw/Popover.svelte';
  import ask from './art/dialog-question-symbolic.svg?url';
  import none from './art/edit-clear-all-symbolic.svg?url';
  import everyone from './art/system-users-symbolic.svg?url';
  import user from './art/user-info-symbolic.svg?url';
  import type { Values } from './security';

  let { values: v, id, label, hidden = true, first = 'system', optional = false, bare = false, state: look, disabled, title }: {
    /** The text under `id`, and where it is kept under `<id>:store`. */
    values: Values;
    id: string;
    label: string;
    hidden?: boolean;
    /** Where it is kept at first. */
    first?: Store;
    /** A VPN's can also be "not required". */
    optional?: boolean;
    /** Without the icon. */
    bare?: boolean;
    state?: 'error';
    disabled?: boolean;
    title?: string;
  } = $props();

  const STORES = {
    user: { icon: user, text: 'Store the password only for this user' },
    system: { icon: everyone, text: 'Store the password for all users' },
    ask: { icon: ask, text: 'Ask for this password every time' },
    none: { icon: none, text: 'The password is not required' },
  };
  type Store = keyof typeof STORES;
  const stores = $derived((Object.keys(STORES) as Store[]).filter((s) => optional || s !== 'none'));
  const store = $derived((v[`${id}:store`] ?? first) as Store);
  const isKept = (s: Store) => s === 'user' || s === 'system';
  let anchor = $state<HTMLElement | null>(null);

  /** change_password_storage_icon: a password that is not kept is put aside, not shown. */
  function keep(to: Store) {
    if (isKept(store) && !isKept(to)) [v[`${id}:old`], v[id]] = [v[id] ?? '', ''];
    else if (!isKept(store) && isKept(to)) v[id] = v[`${id}:old`] ?? '';
    v[`${id}:store`] = to;
    anchor = null;
  }
</script>

<Entry
  {label} {hidden} state={look} marked={false} {disabled} {title} locked={!isKept(store)} bind:value={() => v[id] ?? '', (text) => (v[id] = text)}
  icon={bare ? undefined : STORES[store].icon} iconLabel={STORES[store].text} onicon={(button) => (anchor = button)}
/>
{#if anchor}
  <Popover {anchor} label="Password storage" onclose={() => (anchor = null)}>
    <div class="stores">
      {#each stores as to (to)}<CheckButton radio name="store" checked={store === to} onchange={() => keep(to)}>{STORES[to].text}</CheckButton>{/each}
    </div>
  </Popover>
{/if}

<style>
  .stores { display: flex; flex-direction: column; gap: 12px; white-space: nowrap; }
</style>
