<svelte:options css="injected" />

<script lang="ts">
  // A network's security: the list of kinds, then the fields of the one chosen (libnma, nma-ws-*.ui).
  import CheckButton from '../adw/CheckButton.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import Entry from '../adw/Entry.svelte';
  import Popover from '../adw/Popover.svelte';
  import open from '../icons/document-open-symbolic.svg?url';
  import ask from './art/dialog-question-symbolic.svg?url';
  import everyone from './art/system-users-symbolic.svg?url';
  import user from './art/user-info-symbolic.svg?url';
  import { fieldsOf, KINDS, wrongIn, type Kind, type Security } from './security';

  let { security, kinds, label, checked = true }: {
    security: Security;
    kinds: Kind[];
    label: string;
    /** Mark the wrong fields. */
    checked?: boolean;
  } = $props();

  // nma-ui-utils.c: who may read the password, or nobody.
  const STORES = {
    user: { icon: user, text: 'Store the password only for this user' },
    system: { icon: everyone, text: 'Store the password for all users' },
    ask: { icon: ask, text: 'Ask for this password every time' },
  };
  type Store = keyof typeof STORES;

  const v = $derived(security.values);
  const fields = $derived(fieldsOf(security));
  const wrong = $derived(checked ? wrongIn(fields) : []);
  const storeOf = (id: string) => (v[`${id}:store`] ?? 'system') as Store;
  let menu = $state<{ id: string; anchor: HTMLElement } | null>(null);

  /** change_password_storage_icon: a password to ask for is kept aside, not shown. */
  function store(id: string, to: Store) {
    if (to === 'ask') [v[`${id}:old`], v[id]] = [v[id] ?? '', ''];
    else if (storeOf(id) === 'ask') v[id] = v[`${id}:old`] ?? '';
    v[`${id}:store`] = to;
    menu = null;
  }
  const isShown = (id: string) => fields.some((f) => f.shows?.includes(id) && v[f.id] === 'on');
  const flip = (id: string) => (on: boolean) => (v[id] = on ? 'on' : 'off');
  const isOn = (id: string) => (id.endsWith('provision') ? v[id] !== 'off' : v[id] === 'on');
</script>

<!-- one size group for every login method: the longest name is FAST's "Allow automatic PAC provisioning" -->
<div class="fields" class:logins={security.kind === 'enterprise' || security.kind === 'dynamic'}>
  <span class="name">{label}</span>
  <span class="kinds"><ComboBox {label} options={kinds.map((k) => KINDS[k])} bind:value={() => KINDS[security.kind], (name) => (security.kind = kinds.find((k) => KINDS[k] === name)!)} /></span>
  {#each fields as f (f.id)}
    {@const look = wrong.includes(f.id) ? 'error' : undefined}
    {#if f.toggle}<CheckButton checked={isOn(f.toggle)} onchange={flip(f.toggle)}>{f.label}</CheckButton>
    {:else if f.type === 'check'}<span></span>
    {:else}<span class="name" class:off={f.off} title={f.tip}>{f.label}</span>{/if}
    {#if f.type === 'combo'}
      <ComboBox label={f.label} options={f.options!} disabled={f.off} bind:value={() => v[f.id] ?? f.options![0], (text) => (v[f.id] = text)} />
    {:else if f.type === 'check'}
      <CheckButton checked={isOn(f.id)} disabled={f.off} onchange={flip(f.id)}>{f.label}</CheckButton>
    {:else if f.type === 'file'}
      <!-- ponytail: no certificates to select, so its file window is not opened -->
      <ComboBox label={f.label} options={['Select from file…']} disabled={f.off} wrong={!!look} bind:value={() => '(None)', () => {}} />
    {:else if f.type === 'button'}
      <!-- ponytail: no PAC files either -->
      <button class={['adw-button pick', { wrong: look }]} aria-label={f.label}><span>(None)</span><span class="sym" style:--icon={`url(${open})`}></span></button>
    {:else if f.type === 'password'}
      <Entry
        label={f.label} hidden={!isShown(f.id)} state={look} marked={false} disabled={f.off} locked={storeOf(f.id) === 'ask'} bind:value={() => v[f.id] ?? '', (text) => (v[f.id] = text)}
        icon={f.bare ? undefined : STORES[storeOf(f.id)].icon} iconLabel={STORES[storeOf(f.id)].text} onicon={(anchor) => (menu = { id: f.id, anchor })}
      />
    {:else}
      <Entry label={f.label} state={look} marked={false} title={f.tip} bind:value={() => v[f.id] ?? '', (text) => (v[f.id] = text)} />
    {/if}
  {/each}
</div>

{#if menu}
  {@const { id, anchor } = menu}
  <Popover {anchor} label="Password storage" onclose={() => (menu = null)}>
    <div class="stores">
      {#each Object.entries(STORES) as [to, { text }] (to)}
        <CheckButton radio name="store" checked={storeOf(id) === to} onchange={() => store(id, to as Store)}>{text}</CheckButton>
      {/each}
    </div>
  </Popover>
{/if}

<style>
  .fields { display: grid; grid-template-columns: var(--names, max-content) minmax(0, 1fr); gap: 6px; }
  .logins { grid-template-columns: 254px minmax(0, 1fr); }
  .fields > :global(*) { min-width: 0; white-space: nowrap; }
  .name { align-self: center; text-align: right; }
  .kinds { display: flex; margin-bottom: var(--after-kinds, 0); }
  .name:first-child { margin-bottom: var(--after-kinds, 0); }
  .off { opacity: .5; }
  .pick { display: flex; justify-content: space-between; padding: 5px 10px; }
  .wrong { color: var(--adw-destructive); }
  .stores { display: flex; flex-direction: column; gap: 12px; white-space: nowrap; }
</style>
