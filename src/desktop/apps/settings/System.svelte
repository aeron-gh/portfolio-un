<svelte:options css="injected" />

<script lang="ts" module>
  import type { Component } from 'svelte';

  type Inner = Component<{ onback: () => void }>;
  const VIEWS: Record<string, () => Promise<{ default: Inner }>> = {
    about: () => import('./About.svelte'),
    datetime: () => import('./DateTime.svelte'),
    region: () => import('./Region.svelte'),
    users: () => import('./Users.svelte'),
    'remote-desktop': () => import('./RemoteDesktop.svelte'),
  };
  const loaded: Record<string, Inner | undefined> = {};
  /** Loaded before System itself shows, an inner page asked for from outside is there at once. */
  export const load = async (id: string) => (loaded[id] ??= (await VIEWS[id]?.())?.default);
</script>

<script lang="ts">
  // The System page: cc-system-panel.blp and .c. Its rows open pages of their own, Secure Shell a dialog.
  import { untrack } from 'svelte';
  import ListRow from '../adw/ListRow.svelte';
  import { sym } from './page-icon';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const ROWS = [
    { id: 'region', title: 'Region & Language', subtitle: 'System language and localization', icon: 'org.gnome.Settings-region-symbolic' },
    { id: 'datetime', title: 'Date & Time', subtitle: 'Time zone and clock settings', icon: 'org.gnome.Settings-time-symbolic' },
    { id: 'users', title: 'Users', subtitle: 'Add and remove accounts, change password', icon: 'org.gnome.Settings-users-symbolic' },
    { id: 'remote-desktop', title: 'Remote Desktop', subtitle: 'Allow this device to be used remotely', icon: 'org.gnome.Settings-remote-desktop-symbolic' },
    { id: 'ssh', title: 'Secure Shell', subtitle: 'SSH network access', icon: 'utilities-terminal-symbolic' },
    { id: 'about', title: 'About', subtitle: 'Hardware details and software versions', icon: 'org.gnome.Settings-about-symbolic' },
  ];

  let { open }: { /** The inner page asked for from outside, such as a search result. */ open?: { id: string } } = $props();
  let Sub = $state.raw(untrack(() => open && loaded[open.id]));
  let ssh = $state.raw<typeof import('./SecureShell.svelte').default | null>(null);

  async function show(id: string) {
    if (id === 'ssh') ssh = (await import('./SecureShell.svelte')).default;
    else Sub = await load(id); // ponytail: takes the place of an inner page that is open, the real one goes on top of it
  }
  $effect(() => {
    if (open) void show(open.id);
  });
</script>

{#snippet dialogs()}{#if ssh}{@const SecureShell = ssh}<SecureShell onclose={() => (ssh = null)} />{/if}{/snippet}

<Panel title="System" covered={!!Sub} dialogs={Sub ? undefined : dialogs}>
  <PreferencesPage>
    <div class="adw-boxed-list">
      {#each ROWS as r (r.id)}
        <ListRow title={r.title} subtitle={r.subtitle} onactivate={() => show(r.id)}>
          {#snippet prefix()}<span class="sym" style:--icon={`url(${sym(r.icon)})`}></span>{/snippet}
        </ListRow>
      {/each}
    </div>
    <!-- ponytail: Ubuntu's Software Updater, a program of its own, is not built -->
    <div class="adw-boxed-list">
      <ListRow title="Software Updates" external>
        {#snippet prefix()}<span class="sym" style:--icon={`url(${sym('system-update-symbolic')})`}></span>{/snippet}
      </ListRow>
    </div>
  </PreferencesPage>
</Panel>

{#if Sub}<Sub onback={() => (Sub = undefined)} />{/if}
