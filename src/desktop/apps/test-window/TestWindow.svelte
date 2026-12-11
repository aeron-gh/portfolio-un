<script lang="ts">
  import HeaderBar from '../adw/HeaderBar.svelte';
  import type { AppProps } from '../registry';
  import { launch } from '../../wm/wm.svelte';
  import TestWindow from './TestWindow.svelte';

  let { winId }: AppProps = $props();
  const size = { w: 360, h: 240, minW: 300, minH: 200 };
</script>

<HeaderBar />
<div class="test-app">
  <p class="test-title">Test Window</p>
  <input aria-label="Test input" placeholder="Type here" />
  <button onclick={() => launch('test-window', undefined, { view: TestWindow, size, title: 'Test Dialog', parent: winId })}>Open Dialog</button>
  <small>{winId}</small>
</div>

<style>
  .test-app { flex: 1; min-height: 0; display: grid; place-content: center; justify-items: center; gap: 12px; background: var(--view-bg); color: var(--win-fg); }
  .test-title { font-size: 1.4em; font-weight: 800; }
  input { height: 34px; padding: 0 9px; border: 0; border-radius: 6px; background: rgb(0 0 6 / .05); color: inherit; }
</style>
