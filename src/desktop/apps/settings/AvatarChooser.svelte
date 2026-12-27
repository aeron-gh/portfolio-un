<svelte:options css="injected" />

<script lang="ts">
  // The faces under "Change Avatar": cc-avatar-chooser.blp and .c.
  import { fs } from '../../fs/fs.svelte';
  import { HOME } from '../../fs/vfs';
  import { choose } from '../../shell/file-chooser';
  import { useWindow } from '../../wm/window-context';
  import { launch } from '../../wm/wm.svelte';
  import Popover from '../adw/Popover.svelte';
  import CropPicture from './CropPicture.svelte';

  let { anchor, onpick, onclose }: { anchor: HTMLElement; onpick: (picture: string) => void; onclose: () => void } = $props();
  const FACES = Object.entries(import.meta.glob('./faces/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>).map(([path, url]) => ({ name: path.slice(8, -5), url }));

  const w = useWindow();
  /** cc_avatar_chooser_select_file: a picture from Files, and then the part of it to keep. */
  async function browse() {
    onclose();
    const picked = await choose(w.win.id, { mode: 'open-file', title: 'Browse for more pictures', filters: [{ name: 'Image', mime: 'image/*' }], folder: `${HOME}/Pictures` });
    const url = picked && fs().stat(picked.paths[0])?.url;
    if (url) void launch('settings', { url, onselect: onpick }, { view: CropPicture, size: { w: 400, h: 300, minW: 220, minH: 95 }, title: '', parent: w.win.id });
  }

  /** Kept as a data: address, so the login screen has it at once and without this list. */
  async function pick(url: string) {
    onclose();
    const blob = await (await fetch(url)).blob();
    const reader = new FileReader();
    reader.onload = () => onpick(reader.result as string);
    reader.readAsDataURL(blob);
  }
</script>

<Popover {anchor} label="Change Avatar" {onclose}>
  <div class="box">
    <div class="faces" role="group" aria-label="Stock avatars">
      {#each FACES as f (f.name)}<button aria-label={f.name} onclick={() => void pick(f.url).catch(() => {})}><img src={f.url} alt="" width="80" height="80" /></button>{/each}
    </div>
    <button class="adw-button text file" onclick={browse}>Select a File…</button>
  </div>
</Popover>

<style>
  .file { letter-spacing: .29px; } /* as wide as GTK sets it */
  .box { display: grid; gap: 10px; justify-items: center; }
  .faces { display: grid; grid-template-columns: repeat(5, 86px); column-gap: 10px; }
  .faces button { padding: 3px; border-radius: 9px; outline: none; }
  .faces button:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  .faces button:active { background: color-mix(in srgb, currentColor 16%, transparent); }
  :global(:root[data-focus-ring]) .faces button:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  img { display: block; border-radius: 50%; }
</style>
