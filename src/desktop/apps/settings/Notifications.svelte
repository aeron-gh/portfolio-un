<svelte:options css="injected" />

<script lang="ts">
  // The Notifications page and one app's page: cc-notifications-panel.blp, cc-app-notifications-page.blp and .c.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import reminders2x from './art/appointment-soon@2x.png?url';
  import reminders from './art/appointment-soon.png?url';
  import files2x from './art/org.gnome.Nautilus@2x.png?url';
  import files from './art/org.gnome.Nautilus.png?url';
  import accounts from './art/online-accounts-symbolic.svg?url';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  /** The apps of this machine that say they use notifications (X-GNOME-UsesNotifications). */
  const APPS: { id: string; name: string; icon: [string, string] | string }[] = [
    { id: 'org-gnome-evolution-alarm-notify', name: 'Events and Tasks Reminders', icon: [reminders, reminders2x] },
    { id: 'org-gnome-nautilus', name: 'Files', icon: [files, files2x] },
    { id: 'gnome-online-accounts-panel', name: 'Online Accounts', icon: accounts },
  ];
  /** org.gnome.desktop.notifications.application, with its defaults. */
  const DEFAULTS = { enable: true, 'enable-sound-alerts': true, 'show-banners': true, 'force-expanded': false, 'show-in-lock-screen': true, 'details-in-lock-screen': false };
  type Key = keyof typeof DEFAULTS;

  let app = $state.raw<(typeof APPS)[number] | null>(null);
  const get = (id: string, key: Key) => prefs.apps[`${id}/${key}`] ?? DEFAULTS[key];
  const set = (id: string, key: Key) => (on: boolean) => updatePrefs({ apps: { ...prefs.apps, [`${id}/${key}`]: on } });
</script>

<Panel title="Notifications" covered={!!app}>
  <PreferencesPage>
    <div class="adw-group">
      <div class="adw-boxed-list">
        <SwitchRow title="Do Not Disturb" checked={settings.dnd} onchange={(dnd) => updateSettings({ dnd })} />
        <SwitchRow title="Lock Screen Notifications" checked={prefs.lockScreenNotifications} onchange={(lockScreenNotifications) => updatePrefs({ lockScreenNotifications })} />
      </div>
    </div>
    <div class="adw-group">
      <h2 class="heading">App Notifications</h2>
      <div class="adw-boxed-list">
        {#each APPS as a (a.id)}
          <ListRow title={a.name} value={get(a.id, 'enable') ? 'On' : 'Off'} onactivate={() => (app = a)}>
            {#snippet prefix()}
              {#if typeof a.icon === 'string'}<span class="sym icon" style:--icon={`url(${a.icon})`}></span>
              {:else}<img class="icon" src={a.icon[0]} srcset={`${a.icon[0]} 1x, ${a.icon[1]} 2x`} alt="" width="32" height="32" draggable="false" />{/if}
            {/snippet}
          </ListRow>
        {/each}
      </div>
    </div>
  </PreferencesPage>
</Panel>

{#if app}
  {@const id = app.id}
  <!-- A switch is off, and cannot be changed, while the one it depends on is off. -->
  {@const on = get(id, 'enable')}
  {@const banners = !settings.dnd}
  {@const locked = prefs.lockScreenNotifications}
  <Panel title={app.name} from="Notifications" onback={() => (app = null)}>
    <PreferencesPage>
      <div class="adw-group">
        <div class="adw-boxed-list">
          <SwitchRow title="Notifications" subtitle="Show in notifications list" checked={on} onchange={set(id, 'enable')} />
          <SwitchRow title="Sound" subtitle="Allow notification sounds from app" checked={get(id, 'enable-sound-alerts')} disabled={!on} onchange={set(id, 'enable-sound-alerts')} />
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">Banners</h2>
        <div class="adw-boxed-list">
          <SwitchRow title="Show Banners" subtitle="Show notifications above apps" checked={banners && get(id, 'show-banners')} disabled={!on || !banners} onchange={set(id, 'show-banners')} />
          <SwitchRow
            title="Show Content"
            subtitle="Include message details in notification banners"
            checked={banners && get(id, 'show-banners') && get(id, 'force-expanded')}
            disabled={!on || !banners || !get(id, 'show-banners')}
            onchange={set(id, 'force-expanded')}
          />
        </div>
      </div>
      <div class="adw-group">
        <h2 class="heading">Lock Screen</h2>
        <div class="adw-boxed-list">
          <SwitchRow title="Show Banners" subtitle="Show notifications on lock screen" checked={locked && get(id, 'show-in-lock-screen')} disabled={!on || !locked} onchange={set(id, 'show-in-lock-screen')} />
          <SwitchRow
            title="Show Content"
            subtitle="Include message details on lock screen"
            checked={locked && get(id, 'show-in-lock-screen') && get(id, 'details-in-lock-screen')}
            disabled={!on || !locked || !get(id, 'show-in-lock-screen')}
            onchange={set(id, 'details-in-lock-screen')}
          />
        </div>
      </div>
    </PreferencesPage>
  </Panel>
{/if}

<style>
  .icon { width: 32px; height: 32px; }
</style>
