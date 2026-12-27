<svelte:options css="injected" />

<script lang="ts" module>
  import type { Component } from 'svelte';

  type Inner = Component<{ onback: () => void; opened?: number }>;
  const usage = () => import('./FileHistory.svelte');
  let loaded: Inner | undefined;
  /** File History & Trash, the one inner page that Files opens. */
  export const load = async () => (loaded = (await usage()).default);
</script>

<script lang="ts">
  // The Privacy & Security page: cc-privacy-panel.blp and .c. Every row but one opens a page of its own.
  import { untrack } from 'svelte';
  import ListRow from '../adw/ListRow.svelte';
  import Group from './Group.svelte';
  import { sym } from './page-icon';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  type Row = { title: string; subtitle: string; icon: string; view?: () => Promise<{ default: Inner }> };
  const GROUPS: { title: string; rows: Row[] }[] = [
    { title: 'System', rows: [
      { title: 'Screen Lock', subtitle: 'Automatic screen lock', icon: 'org.gnome.Settings-screen-lock-symbolic', view: () => import('./ScreenLock.svelte') },
      { title: 'Location', subtitle: 'Control access to your location', icon: 'org.gnome.Settings-location-access-symbolic', view: () => import('./Location.svelte') },
      { title: 'File History & Trash', subtitle: 'Remove saved data and files', icon: 'org.gnome.Settings-trash-file-history-symbolic', view: usage },
      { title: 'Telemetry', subtitle: 'Control error and system reporting', icon: 'diagnostics-symbolic', view: () => import('./Telemetry.svelte') },
      { title: 'Connectivity', subtitle: 'Detect connection issues', icon: 'org.gnome.Settings-device-diagnostics-symbolic', view: () => import('./Connectivity.svelte') },
      // ponytail: Security Center, a program of its own, is not built
      { title: 'Security Center', subtitle: 'Configure more security settings', icon: 'security-medium-symbolic' },
    ] },
    { title: 'Devices', rows: [
      { title: 'Cameras', subtitle: 'Control camera access', icon: 'org.gnome.Settings-camera-access-symbolic', view: () => import('./Cameras.svelte') },
      { title: 'Device Security', subtitle: 'Hardware security status and information', icon: 'org.gnome.Settings-device-security-symbolic', view: () => import('./DeviceSecurity.svelte') },
    ] },
  ];

  const opened = Date.now();
  let { open }: { /** Files asked for File History & Trash. */ open?: { id: string } } = $props();
  let Sub = $state.raw(untrack(() => open && loaded));
  const show = async (view: Row['view']) => void (Sub = (await view?.())?.default);
  $effect(() => {
    if (open) void show(usage);
  });
</script>

<Panel title="Privacy & Security" covered={!!Sub}>
  <PreferencesPage>
    {#each GROUPS as g (g.title)}
      <Group title={g.title}>
        <div class="adw-boxed-list">
          {#each g.rows as r (r.title)}
            <ListRow title={r.title} subtitle={r.subtitle} external={!r.view} onactivate={() => show(r.view)}>
              {#snippet prefix()}<span class="sym" style:--icon={`url(${sym(r.icon)})`}></span>{/snippet}
            </ListRow>
          {/each}
        </div>
      </Group>
    {/each}
  </PreferencesPage>
</Panel>

{#if Sub}<Sub {opened} onback={() => (Sub = undefined)} />{/if}
