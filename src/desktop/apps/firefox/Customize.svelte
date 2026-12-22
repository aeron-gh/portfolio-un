<svelte:options css="injected" />

<script lang="ts">
  // New Tab's Customize panel (CustomizeMenu.jsx, ContentSection.jsx). Only the shortcut settings work yet.
  import { onMount, tick } from 'svelte';
  import down from './icons/arrow-down.svg?url';
  import right from './icons/arrow-right.svg?url';
  import close from './icons/close.svg?url';
  import plus from './icons/plus-20.svg?url';
  import settings from './icons/settings.svg?url';
  import Menu from './Menu.svelte';
  import { modalKeys } from './modal';
  import { top, type Open } from './session.svelte';

  let { open = $bindable(), page }: { open: Open | null; page: HTMLElement } = $props();
  let box = $state<HTMLElement>();
  let shutButton = $state<HTMLElement>();
  let select = $state<HTMLElement>();
  let list = $state<DOMRect | null>(null); // the row counter's list, below its button

  const slide = (from: string, to: string) => box!.animate(
    { transform: [from, to] },
    { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250, easing: 'cubic-bezier(.46, .03, .52, .96)', fill: 'forwards' },
  ).finished;
  const away = 'translateX(435px)';
  let leaving = $state(false);
  async function shut(): Promise<void> {
    if (leaving) return;
    leaving = true;
    await slide('none', away);
    open = null;
  }
  onMount(() => {
    box!.focus({ preventScroll: true });
    void slide(away, 'none').then(() => box?.contains(document.activeElement) && shutButton?.focus());
    return () => void tick().then(() => page.querySelector<HTMLElement>('.customize')?.focus({ preventScroll: true }));
  });
  const onkeydown = modalKeys(() => box!, shut);
  function onselectkey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    top.rows = Math.min(4, Math.max(1, top.rows + (e.key === 'ArrowDown' ? 1 : -1)));
  }

  // ThemesList.sys.mjs, showInCompactLayout: a name, then its light and its dark colours
  const THEMES = [
    ['Default', '96deg, #eaddff 39.84%, #ffdbc5 101.72%', '96deg, #3e315f 39.84%, #701c07 101.72%'],
    ['Sun', '90deg, #f9f5e6, #fde8b5 60%, #fbcc77', '90deg, #5f3100, #3e1d00 60%, #270f00'],
    ['Flare', '135deg, #f7eff3, #ffd5ee 60%, #ffb0e2', '135deg, #5f1854, #3c1334 60%, #1e111b'],
    ['Lagoon', '135deg, #ecf3f8, #c5eafe 60%, #a2d3ff', '135deg, #23327b, #17214c 60%, #111524'],
    ['Pine', '135deg, #ecf4f1, #c4f1e0 60%, #90e3c6', '135deg, #004933, #003020 60%, #001e12'],
    ['Ash', '90deg, #fcfbff, #efedf2 60%, #d6d5da', '90deg, #3f3e42, #252428 60%, #171519'],
  ];
  const WALLPAPERS = ['Add an image', 'Firefox', 'Abstract', 'Celestial', 'Photographs', 'Colors'];
</script>

{#snippet toggle(label: string, on = false, run?: () => void)}
  <label class="toggle"><button role="switch" aria-checked={on} onclick={run}></button>{label}</label>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="cover" class:leaving onclick={(e) => e.target === e.currentTarget && shut()} {onkeydown}>
  <div class="menu" role="dialog" tabindex="-1" aria-modal="true" aria-label="Settings" bind:this={box}>
    <button class="close" title="Close" aria-label="Close menu" style:--i="url({close})" bind:this={shutButton} onclick={shut}></button>
    <div class="body">
      <section class="look">
        <h2>Appearance</h2>
        <div class="themes" role="radiogroup" aria-label="Themes">
          {#each THEMES as [name, light, dark], i (name)}
            <button class="theme" role="radio" aria-checked={i === 0} aria-label={name} style:--l="linear-gradient({light})" style:--d="linear-gradient({dark})"></button>
          {/each}
        </div>
        <button class="more"><span>See more themes</span><span class="i" style:--i="url({right})"></span></button>
      </section>
      <section>
        {@render toggle('Wallpapers')}
        <div class="walls" role="group" aria-label="Wallpaper categories">
          <!-- ponytail: plain boxes, as Firefox shows them until Mozilla's server sends the pictures -->
          {#each WALLPAPERS as name, i (name)}
            <div><button class="wall" class:add={!i} class:blue={name === 'Colors'} aria-label={name} style:--i="url({plus})"></button><span>{name}</span></div>
          {/each}
        </div>
      </section>
      <div class="toggles">
        <hr />
        <section>
          {@render toggle('Shortcuts', top.on, () => (top.on = !top.on))}
          {#if top.on}
            <div class="rows">
              <span>Number of rows</span>
              <button
                class="select" role="combobox" aria-label="Number of rows" aria-haspopup="listbox" aria-expanded={!!list} aria-controls={undefined}
                bind:this={select} onclick={() => (list = select!.getBoundingClientRect())} onkeydown={onselectkey}
              >{top.rows}<span class="i" style:--i="url({down})"></span></button>
            </div>
          {/if}
        </section>
        <hr />
        <section>{@render toggle('Widgets')}</section>
        <hr />
        <section>{@render toggle('Recommended stories')}</section>
      </div>
    </div>
    <div class="foot"><button class="link" style:--i="url({settings})">Manage more settings</button></div>
  </div>
</div>
{#if list}
  <!-- a menu opens 3px off the pointer, and a select's list right below its button -->
  <Menu x={list.left - 3} y={list.bottom - 3} width={list.width} first={top.rows - 1} items={[1, 2, 3, 4].map((n) => ({ label: `${n}`, run: () => (top.rows = n) }))} onclose={() => (list = null)} />
{/if}

<style>
  .cover { position: absolute; inset: 0; z-index: 1; overflow: hidden; font: 15px/18px var(--font); --line: #b7b6ba; --ring: #817f84; --icon: #161423; }
  :global(.dark) .cover { --line: #949297; --ring: #949297; --icon: #fcfbff; }
  /* The pencil goes once the panel covers it, and is back as soon as the panel leaves. */
  :global(.newtab:has(> .cover:not(.leaving)) > .customize) { visibility: hidden; transition: visibility 0s .3s; }
  .menu {
    --paper: color-mix(in srgb, var(--box) 96%, transparent);
    position: absolute; inset: 1.875px 1.875px 1.875px auto; display: flex; flex-direction: column; box-sizing: border-box; width: 418px; max-width: calc(100% - 3.75px);
    padding-bottom: 15px; overflow: hidden; border-radius: 16px; background: var(--paper); box-shadow: 0 2px 14px rgb(0 0 0 / .2); outline: none;
  }
  button { padding: 0; border: 0; background: none; color: inherit; font: inherit; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .i, .close::before { display: block; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .close { flex: none; width: 32px; height: 32px; margin: 15px 15px 0 auto; border-radius: 50%; color: var(--icon); }
  .close::before { content: ''; margin: auto; }
  .close:hover, .more:hover, .select:hover { background: var(--hover); }
  .close:active, .more:active { background: var(--press); }
  .body { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 30px; min-height: 0; padding: 3.75px 22.5px 45px; overflow-y: auto; scrollbar-width: none; }
  .look { display: flex; flex-direction: column; gap: 11.25px; }
  h2 { margin: 0; font-size: inherit; font-weight: 600; }

  .themes { display: flex; flex-wrap: wrap; gap: 7.5px; }
  .theme { position: relative; width: 54px; height: 54px; }
  .theme::after { content: ''; position: absolute; inset: 3px; border-radius: 24px 24px 24px 8px; outline: 1px solid var(--ring); background: var(--l); }
  :global(.dark) .theme::after { background: var(--d); }
  .theme[aria-checked='true']::after { outline: 3px solid var(--accent); }
  .theme:hover:not([aria-checked='true'])::after { outline: 3px solid color-mix(in srgb, var(--accent) 40%, var(--hover)); }
  .more {
    display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; height: 50px; padding: 0 15px;
    border: 1px solid var(--line); border-radius: 12px; background: var(--box); color: var(--icon);
  }

  .toggle { display: flex; align-items: center; gap: 7.5px; }
  .toggle button { flex: none; box-sizing: border-box; width: 32px; height: 16px; border: 1px solid var(--ring); border-radius: 8px; }
  .toggle button::before { content: ''; display: block; width: 12px; height: 12px; margin: 1px; border-radius: 50%; background: var(--ring); transition: translate 100ms; }
  .toggle button:hover { background: var(--hover); }
  .toggle button:active { background: var(--press); }
  .toggle [aria-checked='true'], .toggle [aria-checked='true']:active { border-color: transparent; background: var(--accent); background-clip: border-box; }
  .toggle [aria-checked='true']:hover { background: var(--accent-hover); }
  .toggle [aria-checked='true']::before { translate: 16px; background: var(--box); }

  .walls { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 86px; gap: 45px 11.25px; margin: 15px 0; font-size: 13px; line-height: 15px; text-align: center; }
  .wall { display: block; box-sizing: border-box; width: 100%; height: 86px; margin-bottom: 6px; border-radius: 8px; box-shadow: 0 1px 4px rgb(12 12 13 / .2); }
  .wall:hover { filter: brightness(55%); }
  .blue { background: #76c1ff; }
  .add { margin-bottom: 4px; border: 2px dashed #cfcfd8; box-shadow: none; }
  .add::after { content: ''; display: block; width: 20px; height: 20px; margin: auto; background: light-dark(#252428, #fcfbff); mask: var(--i) center / 20px no-repeat; }

  .toggles { display: flex; flex-direction: column; gap: 22.5px; }
  .toggles section { margin: 11.25px 0; }
  hr { margin: 0 -15px; border: 0; border-top: 1px solid var(--line); }
  .rows > span { margin-top: 3.92px; } /* measured */
  .walls span, .rows > span { position: relative; top: .5px; } /* Firefox draws 13px text a pixel lower than Chrome */
  .rows { display: flex; align-items: center; justify-content: space-between; margin: 9.375px 7.5px 7.54px 45.125px; color: color-mix(in srgb, currentColor 69%, transparent); font-size: 13px; }
  .select { display: flex; align-items: center; gap: 7.5px; height: 34px; padding: 0 15px; border: 1px solid var(--ring); border-radius: 17px; color: var(--icon); font-size: 15px; font-weight: 600; }

  .foot { position: absolute; bottom: 0; left: 0; width: 100%; box-sizing: border-box; padding: 22.5px; background: linear-gradient(to right, var(--paper) calc(100% - 30px), transparent); }
  .foot::before {
    content: ''; position: absolute; top: -37.5px; left: 0; right: 0; height: 37.5px; pointer-events: none;
    background: linear-gradient(to bottom, transparent, var(--paper)); mask-image: linear-gradient(to right, #000 calc(100% - 30px), transparent);
  }
  .link { position: relative; display: block; height: 20px; padding: 0 1px 0 23.5px; color: var(--accent); font-size: 13px; line-height: 21px; text-decoration: underline; }
  .link::before { content: ''; position: absolute; top: 2px; left: 1px; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  .link:hover { color: var(--accent-hover); text-decoration: none; }
  @media (prefers-reduced-motion: reduce) { .toggle button::before { transition: none; } }
</style>
