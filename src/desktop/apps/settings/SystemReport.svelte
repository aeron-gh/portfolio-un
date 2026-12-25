<svelte:options css="injected" />

<script lang="ts">
  // The System Report window: cc-telemetry-insights-example.blp and .c.
  import { fs } from '../../fs/fs.svelte';
  import { HOME } from '../../fs/vfs';
  import { layers } from '../../system/layers.svelte';
  import { inUse } from '../../system/locale.svelte';
  import { zoneLetters } from '../../system/zones';
  import { close, launch } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import { timeZone } from '../host';
  import type { AppProps } from '../registry';
  import { systemReport } from './reports';

  let { winId }: AppProps = $props();

  const CACHE = `${HOME}/.cache/ubuntu-insights`;
  if (!fs().exists(CACHE)) fs().mkdir(CACHE); // ubuntu-insights makes it with the first report
  const now = new Date();
  const pixels = [screen.width, screen.height].map((n) => Math.round(n * devicePixelRatio)).join('x');
  const report = systemReport({ now, screen: pixels, timezone: zoneLetters(timeZone(), now.getTime()), language: inUse.language });
  let scroller = $state<HTMLElement>();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="report" onkeydown={(e) => e.key === 'Escape' && !layers.open && close(winId)} onmousedown={keepFocus}>
  <HeaderBar flat />
  <div class="body">
    <div class="scroller" bind:this={scroller}>
      <!-- svelte-ignore a11y_autofocus -->
      <p>This is a system report example with real data from this computer. System reports are temporarily stored in <button autofocus onclick={() => void launch('files', { path: CACHE })}>~/.cache/ubuntu-insights</button> before being sent to Canonical.</p>
      <pre>{report}</pre>
    </div>
    <Scrollbar target={scroller} />
  </div>
</div>

<style>
  .report { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; min-width: 0; overflow: hidden auto; scrollbar-width: none; padding: 29px 24px; }
  p { margin: 0 0 12px; line-height: 17.6px; }
  button { display: inline; font: 14.67px/1 'DejaVu Sans Mono', var(--font-ubuntu-mono), monospace; color: var(--adw-link); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  pre { margin: 0; padding: 12px; font: 14.67px/18px var(--font-ubuntu-mono), monospace; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; background: var(--view-bg); }
</style>
