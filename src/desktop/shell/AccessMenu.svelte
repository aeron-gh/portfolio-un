<svelte:options css="injected" />

<script lang="ts">
  // The accessibility button and its menu (status/accessibility.js, ATIndicator).
  import { access, updateAccess } from '../system/access.svelte';
  import { session } from '../system/session.svelte';
  import { launch } from '../wm/wm.svelte';
  import type { MenuItem } from './menu';
  import { hideOverview } from './overview.svelte';
  import { icon } from './panel-icons';
  import StatusMenu from './StatusMenu.svelte';

  const LARGE = 1.25; // DPI_FACTOR_LARGE
  const SWITCHES = [
    ['highContrast', 'High Contrast'],
    ['zoom', 'Zoom'],
    ['textScale', 'Large Text'],
    ['screenReader', 'Screen Reader'],
    ['screenKeyboard', 'Screen Keyboard'],
    ['visualAlerts', 'Visual Alerts'],
    ['stickyKeys', 'Sticky Keys'],
    ['slowKeys', 'Slow Keys'],
    ['bounceKeys', 'Bounce Keys'],
    ['mouseKeys', 'Mouse Keys'],
  ] as const;
  const isOn = (id: string) => (id === 'textScale' ? access.textScale > 1 : access[id as 'zoom']);
  const visible = $derived(access.menu || SWITCHES.some(([id]) => isOn(id)));

  const more: MenuItem[] = [{ kind: 'separator' }, { kind: 'item', id: '/settings', label: 'Accessibility Settings' }];
  const items: MenuItem[] = $derived([
    ...SWITCHES.map(([id, label]): MenuItem => ({ kind: 'item', id, label, on: isOn(id) })),
    ...(session.state === 'session' ? more : []),
  ]);

  function activate(id: string) {
    if (id === 'textScale') return updateAccess({ textScale: isOn(id) ? 1 : LARGE });
    if (id !== '/settings') return updateAccess({ [id]: !isOn(id) });
    hideOverview();
    void launch('settings', { page: 'universal-access' });
  }
</script>

{#if visible}
  <StatusMenu name="accessibility" label="Accessibility" {items} onactivate={activate}>
    <span class="sym" style:--icon={`url(${icon('accessibility-menu-symbolic')})`}></span>
  </StatusMenu>
{/if}

<style>
  .sym { display: block; margin: 0 10px; } /* a 16px icon in a 24px slot, with 6px more on each side than the system menu's */
</style>
