<svelte:options css="injected" />

<script lang="ts">
  // xdg-desktop-portal-gnome's wallpaperdialog.ui, wallpaperpreview.ui and wallpaperpreview.css.
  import HeaderBar from '../apps/adw/HeaderBar.svelte';
  import { keepFocus } from '../apps/adw/keep-focus';
  import type { AppProps } from '../apps/registry';
  import system from '../assets/set-background/system.svg?url';
  import workspaces from '../assets/set-background/workspace-indicator.svg?url';
  import { fs } from '../fs/fs.svelte';
  import { formatClock } from '../system/clock';
  import { inUse } from '../system/locale.svelte';
  import { settings, wallNow } from '../system/settings.svelte';
  import { keepBackground } from '../system/wallpapers';
  import { close } from '../wm/wm.svelte';

  let { winId, args }: AppProps = $props();
  // svelte-ignore state_referenced_locally
  const { path, onset } = args as { path: string; onset?: () => void };
  const url = fs().stat(path)?.url;
  const set = () => (keepBackground(path), close(winId), onset?.());
  const { time } = formatClock(wallNow(), settings.clock24, inUse.tag);
</script>

{#snippet start()}<button class="adw-button text" style:min-width="80px" onclick={() => close(winId)}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" style:min-width="80px" onclick={set}>Set</button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="set-background" onmousedown={keepFocus}>
  <HeaderBar flat controls={false} {start} {end} />
  {#if url}
    <div class="preview" style:background-image="url({JSON.stringify(url)})">
      <div class="panel"><img src={workspaces} alt="" width="69" height="20" /><span>{time}</span><img src={system} alt="" width="76" height="16" /></div>
      <div class="win back"></div>
      <div class="win front"></div>
    </div>
  {:else}
    <div class="preview">Failed to load image file</div>
  {/if}
</div>

<style>
  .set-background { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--win-bg); color: var(--win-fg); }
  .preview { position: relative; flex: 1; margin: 24px; background: center / cover; }
  .panel { display: flex; align-items: center; height: 20px; padding: 0 4px; background: #000; color: #fff; font-size: 6px; font-weight: bold; }
  .panel span { flex: 1; text-align: center; }

  /* Both windows are centred with their margins, so each stands off the middle by half of them. */
  .win {
    position: absolute; left: round(50% - 37.5px, 1px); top: calc(50% - 25px); width: 150px; height: 100px; border-radius: 6px; overflow: hidden; background: var(--win-bg);
    box-shadow: 0 1px 4px 1px rgb(0 0 0 / 13%), 0 1px 10px 5px rgb(0 0 0 / 9%), 0 3px 16px 8px rgb(0 0 0 / 4%), 0 0 0 1px rgb(0 0 0 / 5%);
  }
  .front { left: round(50% - 112.5px, 1px); top: round(50% - 62.5px, 1px); }
  .win::before { content: ''; display: block; height: 15px; box-shadow: inset 0 -1px var(--hb-shade); }
  .front::before { background: var(--hb-bg); }
</style>
