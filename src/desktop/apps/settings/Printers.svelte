<svelte:options css="injected" />

<script lang="ts">
  // The Printers page: cc-printers-panel.blp, on a computer without a printer.
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import StatusPage from '../adw/StatusPage.svelte';
  import { icon } from '../icons';
  import AddPrinter from './AddPrinter.svelte';
  import printer from './icons/org.gnome.Settings-printers-symbolic.svg?url';
  import Panel from './Panel.svelte';

  const w = useWindow();
  const add = () => void launch('settings', undefined, { view: AddPrinter, size: { w: 480, h: 490, minW: 480, minH: 490 }, title: 'Add Printer', parent: w.win.id });
</script>

<!-- There is nothing to search in without a printer. -->
{#snippet end()}<button class="adw-button flat image" aria-label="Search" title="Search" disabled><span class="sym" style:--icon={`url(${icon('edit-find-symbolic')})`}></span></button>{/snippet}

<Panel title="Printers" {end}>
  <StatusPage icon={printer} title="No Printers"><button class="adw-button suggested pill" onclick={add}>Add Printer…</button></StatusPage>
</Panel>
