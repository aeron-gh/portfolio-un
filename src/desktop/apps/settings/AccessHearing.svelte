<svelte:options css="injected" />

<script lang="ts">
  // cc-ua-hearing-page.blp and .c.
  import { access, updateAccess } from '../../system/access.svelte';
  import { ring } from '../../system/bell';
  import { prefs } from '../../system/prefs.svelte';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import ComboRow from '../adw/ComboRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Group from './Group.svelte';
  import { overamplify } from './overamplify';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  const w = useWindow();
</script>

<Panel title="Hearing" from="Accessibility" {onback}>
  <PreferencesPage>
    <div>
      <div class="adw-boxed-list">
        <SwitchRow title="Overamplification" subtitle="Allow volume to exceed 100%, with reduced sound quality" checked={prefs.overamplify} onchange={overamplify} />
      </div>
      <p>System volume can be adjusted in <button onclick={() => launch('settings', { page: 'sound' })}>Sound</button> settings</p>
    </div>
    <Group title="Visual Alerts" description="Use a visual indication when an alert sound occurs">
      <div class="adw-boxed-list">
        <SwitchRow title="Visual Alerts" checked={access.visualAlerts} onchange={(visualAlerts) => updateAccess({ visualAlerts })} />
        <ComboRow title="Flash Area" items={['Entire Screen', 'Entire Window']} disabled={!access.visualAlerts} bind:selected={() => +access.flashWindow, (i) => updateAccess({ flashWindow: !!i })} />
      </div>
    </Group>
    <ButtonRow title="Test Flash" disabled={!access.visualAlerts} onactivate={() => ring(w.win.id)} />
  </PreferencesPage>
</Panel>

<style>
  p { margin: 9px 0 0; opacity: .55; line-height: 18px; }
  p button { color: var(--adw-link); text-decoration: underline; cursor: pointer; }
</style>
