<svelte:options css="injected" />

<script lang="ts">
  // The Appearance page: cc-background-panel.blp, cc-background-preview.c, cc-background-chooser.blp and preview.css.
  import { onDestroy } from 'svelte';
  import { fs, fsState } from '../../fs/fs.svelte';
  import { HOME } from '../../fs/vfs';
  import { choose } from '../../shell/file-chooser';
  import type { Accent } from '../../system/settings';
  import { updateLook } from '../../system/look';
  import { currentStyle, settings } from '../../system/settings.svelte';
  import { addPicture, ownPictures, pictures, setWallpaper, WALLPAPERS } from '../../system/wallpapers';
  import { useWindow } from '../../wm/window-context';
  import Toast from '../adw/Toast.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const urls = import.meta.glob('./{icons,thumbs}/*.{svg,avif}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const thumb = (light: string, dark?: string) => urls[`./thumbs/${dark ? light.replace(/-light$/, '') : light}.avif`];

  /** libadwaita's --accent-<name>, which stay the same in the dark style. */
  const ACCENTS: [id: Accent, name: string, colour: string][] = [
    ['blue', 'Blue', '#0073e5'], ['teal', 'Teal', '#308280'], ['green', 'Green', '#4b8501'], ['yellow', 'Yellow', '#c88800'], ['orange', 'Orange', '#e95420'],
    ['red', 'Red', '#da3450'], ['pink', 'Pink', '#b34cb3'], ['purple', 'Purple', '#7764d8'], ['slate', 'Slate', '#657b69'], ['brown', 'Warty Brown', '#b39169'],
  ];
  const shown = $derived((fsState.version, pictures(settings.wallpaper ?? 'Ubuntu')));
  // Choosing what is already chosen does nothing: no screen fade.
  const setStyle = (style: 'light' | 'dark') => style !== currentStyle() && updateLook({ style });
  const setAccent = (accent: Accent) => accent !== settings.accent && updateLook({ accent });

  // cc-background-chooser.c: the pictures of one's own come first. One is deleted once the toast that offers Undo is gone.
  const w = useWindow();
  const own = $derived((fsState.version, ownPictures()));
  let removed = $state.raw<string[]>([]);
  const recent = $derived(own.filter((p) => !removed.includes(p.path)));
  function forget() {
    const paths = removed;
    removed = [];
    for (const p of paths) if (fs().exists(p)) fs().remove(p);
  }
  onDestroy(forget);
  async function add() {
    const picked = await choose(w.win.id, { mode: 'open-files', title: 'Select Picture', filters: [{ name: 'Image', mime: 'image/*' }], folder: `${HOME}/Pictures` });
    picked?.paths.forEach(addPicture);
  }

  /** GtkFlowBox: the arrow keys move inside it and stop at its edges. */
  function onkeydown(e: KeyboardEvent) {
    const cells = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[aria-pressed]')];
    const top = (c: HTMLElement) => c.getBoundingClientRect().top;
    const columns = cells.filter((c) => top(c) === top(cells[0])).length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
    if (!by || !cells.includes(e.target as HTMLElement)) return;
    e.preventDefault();
    cells[cells.indexOf(e.target as HTMLElement) + by]?.focus();
  }
</script>

{#snippet preview(style: 'light' | 'dark', label: string)}
  <button class="style" aria-pressed={currentStyle() === style} aria-label={label} data-takes-focus onclick={() => setStyle(style)}>
    <span class="preview" style:background-image={`url(${style === 'dark' ? shown.wallpaperDark : shown.wallpaperLight})`}>
      <span class="win back"></span>
      <span class="win front {style}"></span>
    </span>
  </button>
{/snippet}

{#snippet wall(id: string, name: string, src: string)}
  <button class="wall" aria-label={name} aria-pressed={settings.wallpaper === id} data-takes-focus onclick={() => setWallpaper(id)}>
    <img {src} alt="" width="144" height="108" draggable="false" />
    <span class="check"><span class="sym" style:--icon={`url(${urls['./icons/background-selected-symbolic.svg']})`}></span></span>
  </button>
{/snippet}

<Panel title="Appearance">
<PreferencesPage min={436}>
  <div class="adw-group">
    <h2 class="heading">Style</h2>
    <div class="adw-boxed-list card styles">
      <div class="clamp" role="group" aria-label="Style">
        {@render preview('light', 'Default')}
        {@render preview('dark', 'Dark')}
        <span>Default</span>
        <span>Dark</span>
      </div>
    </div>
  </div>

  <div class="adw-group">
    <h2 class="heading">Accent Color</h2>
    <div class="adw-boxed-list card accents" role="group" aria-label="Accent Color">
      {#each ACCENTS as [id, name, colour] (id)}
        <button style:--colour={colour} aria-label={name} title={name} aria-pressed={settings.accent === id} data-takes-focus onclick={() => setAccent(id)}></button>
      {/each}
    </div>
  </div>

  <div class="adw-group">
    <div class="header">
      <h2 class="heading">Background</h2>
      <button class="adw-button flat add" onclick={add}><span class="sym" style:--icon={`url(${urls['./icons/list-add-symbolic.svg']})`}></span>Add Picture…</button>
    </div>
    <div class="adw-boxed-list" role="group" aria-label="Background">
      {#if recent.length}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="walls own" {onkeydown}>
          {#each recent as { path, url }, i (path)}
            <div class="cell">
              {@render wall(path, `Recent background ${i + 1}`, url)}
              <button class="remove" aria-label="Remove Background" title="Remove Background" onclick={() => (removed = [...removed, path])}><span class="sym" style:--icon={`url(${urls['./icons/cross-small-symbolic.svg']})`}></span></button>
            </div>
          {/each}
        </div>
      {/if}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="walls" {onkeydown}>
        {#each WALLPAPERS as [name, light, dark] (name)}{@render wall(name, name, thumb(light, dark))}{/each}
      </div>
    </div>
  </div>
</PreferencesPage>
{#if removed.length}
  {#key removed}<Toast title={removed.length === 1 ? 'Background removed' : `${removed.length} backgrounds removed`} button="Undo" onbutton={() => (removed = [])} ondismiss={forget} />{/key}
{/if}
</Panel>

<style>
  .card { padding: 2px; } /* list > row */
  .header { display: flex; align-items: center; justify-content: space-between; min-height: 34px; }
  .header .heading { font-size: 1em; font-weight: bold; }

  /* AdwClamp, 300 to 400px, around a grid of two equal columns with margins 18, 12, 12 and 12. */
  .styles { container-type: inline-size; }
  .clamp {
    --w: min(100cqw, round(down, 300px + 100px * (1 - pow(1 - clamp(0, tan(atan2(100cqw - 300px, 300px)), 1), 3)), 1px));
    --col: round(up, (var(--w) - 48px) / 2, 1px); /* GtkGrid: whole pixels, the odd one to the first column */
    width: var(--w); margin-left: round(down, (100cqw - var(--w)) / 2, 1px); padding: 18px 12px 12px;
    display: grid; grid-template-columns: var(--col) minmax(0, 1fr); gap: 12px 24px; line-height: 18px; text-align: center;
  }
  .style { padding: 3px; border-radius: 9px; outline: none; }
  .style[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--accent); }
  :global(:root[data-focus-ring]) .style:focus { box-shadow: 0 0 0 3px var(--accent), 0 0 0 6px color-mix(in srgb, var(--adw-accent) 30%, transparent); }
  :global(:root[data-focus-ring]) .style[aria-pressed='true']:focus { box-shadow: 0 0 0 3px var(--adw-accent), 0 0 0 6px color-mix(in srgb, var(--adw-accent) 30%, transparent); }

  /* cc_background_preview_size_allocate: windows half as large as the picture, 15% in from its corners. */
  .preview { position: relative; display: block; height: round(down, (var(--col) - 6px) * .75, 1px); border-radius: 6px; overflow: hidden; background: center / cover; }
  .win {
    --bg: #242424; --bar: #303030; --side: #2a2a2a; --shade: rgb(0 0 0 / 36%);
    position: absolute; width: round(up, 50%, 1px); height: round(up, 50%, 1px); border-radius: 6px; overflow: hidden; background: var(--bg);
    box-shadow: 0 1px 4px 1px rgb(0 0 0 / 13%), 0 1px 10px 5px rgb(0 0 0 / 9%), 0 3px 16px 8px rgb(0 0 0 / 4%), 0 0 0 1px rgb(0 0 0 / 5%);
  }
  .win.light { --bg: #fafafa; --bar: #fff; --shade: rgb(0 0 0 / 12%); }
  .back { right: round(down, 15%, 1px); top: round(down, 15%, 1px); }
  .front { left: round(down, 15%, 1px); bottom: round(down, 15%, 1px); }
  .win::before { content: ''; position: absolute; }
  .back::before { inset: 0 auto 0 0; width: 30px; background: var(--side); box-shadow: inset -1px 0 var(--shade); }
  .front::before { inset: 0 0 auto; height: 15px; background: var(--bar); box-shadow: 0 1px color-mix(in srgb, var(--shade) 50%, transparent), 0 2px 4px color-mix(in srgb, var(--shade) 50%, transparent); }

  .accents { display: flex; justify-content: center; gap: 12px; padding: 14px 2px; }
  .accents button { position: relative; flex: none; width: 30px; height: 30px; border-radius: 50%; outline: none; }
  .accents button::before { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--colour); } /* a fill on the button itself thickens its ring in Chrome */
  .accents button[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--colour); }
  :global(:root[data-focus-ring]) .accents button:focus { box-shadow: 0 0 0 3px color-mix(in srgb, var(--colour) 30%, transparent); }
  :global(:root[data-focus-ring]) .accents button[aria-pressed='true']:focus { box-shadow: 0 0 0 3px var(--colour), 0 0 0 6px color-mix(in srgb, var(--colour) 30%, transparent); }
  /* AdwBreakpoint max-width: 420px */
  @container (max-width: 420px) { .accents { gap: 6px; padding-block: 8px; } }

  /* GtkFlowBox: as many 150px cells as fit, 12px apart, centred. */
  .walls { display: grid; grid-template-columns: repeat(auto-fill, 150px); justify-content: center; gap: 12px; padding: 12px; }
  .own { padding-bottom: 24px; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); margin-bottom: 12px; } /* recent_box: a GtkSeparator with 12px over and under it */
  .cell { position: relative; display: grid; }
  .wall { position: relative; padding: 3px; border-radius: 9px; outline: none; }
  .wall img { border-radius: 6px; object-fit: cover; }
  .remove { position: absolute; top: 9px; right: 9px; display: grid; padding: 2px; border-radius: 50%; background: rgb(0 0 0 / 65%); color: rgb(255 255 255 / 90%); } /* button.osd.circular */
  .remove:hover { background: color-mix(in srgb, black calc(.85 * 65%), currentColor calc(.15 * 65%)); color: #fff; }
  .remove:active { background: color-mix(in srgb, black calc(.75 * 65%), currentColor calc(.25 * 65%)); color: #fff; }
  :global(:root[data-focus-ring]) .remove:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  :global(:root[data-focus-ring]) .wall:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .check { position: absolute; right: 9px; bottom: 9px; display: grid; padding: 2px; border-radius: 50%; background: var(--accent); color: #fff; opacity: 0; transition: opacity 200ms var(--ease); }
  [aria-pressed='true'] > .check { opacity: 1; }
</style>
