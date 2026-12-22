<svelte:options css="injected" />

<script lang="ts">
  // about:newtab with Nova on and stories, sponsored tiles and widgets off (activity-stream.css)
  import edit from './icons/edit-outline.svg?url';
  import google from './icons/google.png?url';
  import logo from './icons/about-logo.png?url';
  import logo2x from './icons/about-logo@2x.png?url';
  import more from './icons/more.svg?url';
  import pin from './icons/pin-12.svg?url';
  import plus from './icons/plus.svg?url';
  import wordmark from './icons/firefox-wordmark.svg?url';
  import { colorFor } from './links';
  import type * as Panels from './panels';
  import { top, type Handoff, type Open } from './session.svelte';

  let { handoff, panels, onopen, onsearch }: {
    handoff: Handoff; panels: Promise<typeof Panels>; onopen: (url: string) => void; onsearch: () => void;
  } = $props();
  const shown = $derived(top.links.slice(0, top.rows * 8));
  let open = $state<Open | null>(null);
  let page = $state<HTMLElement>();
  const modal = $derived(!!open && open.what !== 'menu');
  // The menu opens on the press, or on a click from the keyboard.
  const menu = (at: number) => (e: MouseEvent) => {
    if (e.type === 'click' ? e.detail : e.button) return;
    open = open?.at === at ? null : { what: 'menu', at, anchor: e.currentTarget as HTMLElement };
  };
</script>

{#snippet add()}
  <button aria-label="Add Shortcut" title="Add Shortcut" style:--i="url({plus})" onclick={() => (open = { what: 'form', at: top.links.length })}></button>
{/snippet}

<div class="newtab" bind:this={page}>
  <div class="scroll" inert={modal} onscroll={() => open?.what === 'menu' && (open = null)}>
  <div class="page">
    <h1 class="brand" aria-label="Firefox">
      <span class="logo" style:--logo="image-set(url({logo}) 1x, url({logo2x}) 2x)"></span>
      <span class="wordmark" style:--i="url({wordmark})"></span>
    </h1>
    <div class="search">
      <!-- the search-handoff button: what is typed goes to the address bar -->
      <button class="handoff {handoff}" style:--g="url({google})" onclick={onsearch}><span>Search with Google or enter address</span></button>
    </div>
    {#if top.on}
    <ul class="sites">
      {#each shown as site, i (site.url)}
        <li class="site" class:wide={i >= top.rows * 6} class:active={open?.what === 'menu' && open.at === i}>
          <a href={site.url} title={site.title} onclick={(e) => (e.preventDefault(), onopen(site.url))}>
            <span class="tile">
              <!-- never visited, so a coloured letter, as on a fresh profile -->
              <span class="letter" style:background={colorFor(site.title)}>{site.title[0]}</span>
              <span class="pin" style:--i="url({pin})"></span>
            </span>
            <span class="title"><span>{site.title}</span></span>
          </a>
          <button class="more" aria-label="Open context menu for {site.title}" aria-haspopup="menu" style:--i="url({more})" onmousedown={menu(i)} onclick={menu(i)}></button>
          <!-- a full row has no room for the add button, so it shows beside the last tile -->
          {#if i === shown.length - 1 && shown.length % 8 === 0 && top.rows < 4}<div class="add over">{@render add()}</div>{/if}
        </li>
      {/each}
      {#if !shown.length || shown.length % 8}<li class="add" class:wide={shown.length >= top.rows * 6}>{@render add()}</li>{/if}
    </ul>
    {/if}
  </div>
  </div>
  <button
    class="customize" aria-label="Customize New Tab" aria-haspopup="dialog" inert={modal} style:--i="url({edit})"
    onclick={() => (open = { what: 'customize', at: 0 })}
  ><span>Customize</span></button>
  {#if open}{#await panels then { Customize, Shortcuts }}{#key open}{@const Part = open.what === 'customize' ? Customize : Shortcuts}<Part bind:open page={page!} />{/key}{/await}{/if}
</div>

<style>
  .newtab {
    --text: #180e30; --box: #fff; --edge: 10%; --near: rgb(0 0 0 / .02); --far: rgb(0 0 0 / .04); --lift: rgb(58 57 68 / .2); --accent: #764edd; --accent-hover: #5939a8; --on-accent: #fff; --wordmark: #20123a;
    --bg: #f7f6fb; --hover: #d2c8ec; --press: #b6aad9; --field-focus-bg: var(--box); --field-focus-text: var(--text);
    position: absolute; inset: 0; background: var(--bg); color: var(--text); font: 15px/18px var(--font); color-scheme: light;
  }
  :global(.dark) .newtab { --text: #f2f0f8; --box: #252428; --edge: 6%; --near: rgb(0 0 0 / .06); --far: rgb(0 0 0 / .12); --lift: rgb(0 0 0 / .8); --accent: #b89cff; --accent-hover: #d4c1ff; --on-accent: #252428; --wordmark: #fbfbfe; --bg: #131215; --hover: #75669f; --press: #9687c0; color-scheme: dark; }
  .scroll { position: absolute; inset: 0; overflow: auto; container-type: size; }
  .more, .add button, .customize { --mask: var(--i) center / 16px no-repeat; }

  /* The logo stays 170px down. Taller than 700px, the search box gets 22.5px above and below. */
  .page { display: flex; flex-direction: column; align-items: center; padding: 170px 22.5px 0; }
  .brand { display: flex; height: 64px; margin: 0 0 30px; }
  .logo { width: 64px; height: 64px; background: var(--logo) center / 64px auto no-repeat; }
  .wordmark { display: none; width: 105px; height: 64px; margin-left: 15px; background: var(--wordmark); mask: var(--i) center / 105px auto no-repeat; }
  .search { width: 333.75px; margin: 22.5px 0 30px; } /* 4 of the outer grid's 75px columns */
  @container (height > 700px) { .search { padding-block: 22.5px; } }
  .handoff {
    display: flex; align-items: center; width: 100%; height: 52px; padding: 0 7.5px 0 45px; box-sizing: border-box;
    border: 1px solid transparent; border-radius: 9999px; color: inherit; font: inherit; text-align: start; cursor: text;
    background: var(--box) var(--g) 16px 50% / 24px auto no-repeat;
    box-shadow: 0 .375px 1.5px var(--near), 0 3px 12px var(--far);
  }
  .handoff span { margin-left: 3.75px; opacity: .54; }
  /* contentSearchHandoffUI.css: lit while it holds the keys, faded while the address bar is typed in */
  .caret { position: relative; border-color: var(--accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent); }
  .caret::before { content: ''; position: absolute; top: 17px; left: 45px; width: 1px; height: 17px; background: var(--text); animation: caret 1134ms steps(2, start) infinite; }
  .typing { opacity: .5; }
  @keyframes caret { to { visibility: hidden; } }

  /* The outer grid is the page less 22.5px each side */
  @container (width >= 873.75px) { .search { width: 506.25px; } } /* 6 columns */
  @container (width >= 1046.25px) { .wordmark { display: block; } }
  @container (width >= 1218.75px) { .search { width: 851.25px; } } /* 10 columns */

  /* Nova's .top-sites-list: 6 or 8 columns, centred. An empty column still takes its gap. */
  .sites { display: grid; grid-template-columns: repeat(6, auto); justify-content: center; gap: 22.5px 11.25px; margin: 11.25px 0 30px; padding: 0; list-style: none; }
  .site { position: relative; width: 75px; }
  .site a { display: grid; grid-template-rows: 75px auto; justify-items: center; color: inherit; text-decoration: none; outline: none; }
  .tile {
    position: relative; align-self: end; display: grid; place-items: center; width: 64px; height: 64px; box-sizing: border-box;
    border: 1px solid color-mix(in srgb, var(--text) var(--edge), transparent); border-radius: 12px; background: var(--box);
    box-shadow: 0 .25px .75px var(--near), 0 2px 6px var(--far);
  }
  .letter {
    display: grid; place-items: center; width: 40px; height: 40px; border-radius: 9999px; font-size: 22px; text-transform: uppercase;
    color: color-mix(in srgb, var(--text) 70%, transparent);
  }
  .title {
    width: 75px; height: 36px; padding-top: 7.5px; font-size: 14.6667px; line-height: 18px; text-align: center; word-break: break-word;
  }
  .title span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .pin, .more { position: absolute; opacity: 0; }
  .pin, .more::before { background: currentColor; mask: var(--mask); }
  .pin { top: 1.125px; left: 1px; width: 12px; height: 12px; --mask: var(--i) center / 12px no-repeat; }
  .more { top: 7.5px; left: 46.3px; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 9999px; background: none; color: #161423; }
  .more::before { content: ''; display: block; width: 24px; height: 24px; }
  .more:hover { background: var(--hover); }
  .more:active, .active .more { background: var(--press); }
  :global(.dark) .more { color: #fcfbff; }
  /* Hovered, its pin and menu button fade in. */
  .site:is(:hover, :focus-within, .active) .tile { box-shadow: 0 2px 8px var(--lift); }
  .site:is(:hover, :focus-within, .active) :is(.pin, .more) { opacity: 1; transition: opacity 100ms ease-out 50ms; }
  .site a:focus-visible .tile { outline: 2px solid var(--accent); outline-offset: 2px; }

  /* The 7th and 8th of a row need the 8-column grid: the outer grid from 1001.25px. */
  .add { width: 75px; }
  .wide { display: none; }
  .over { position: absolute; top: 0; left: 100%; padding-bottom: 30px; opacity: 0; transition: opacity 200ms ease-out; }
  .site:hover .over { opacity: 1; transition-delay: 200ms; }
  .sites:has(:focus-visible) .over { opacity: 1; }
  .sites:has(.active) .over { opacity: 0; }
  .add:only-child { grid-column: 1 / -1; min-height: 148.5px; }
  @container (width >= 1046.25px) { .wide { display: block; } .sites { grid-template-columns: repeat(8, auto); } }
  .add button, .customize { position: relative; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 9999px; background: var(--accent); }
  .add button:hover, .customize:hover { background: var(--accent-hover); }
  .add button { margin: 23px 17.5px 0; }
  .add button::after, .customize::after { content: ''; background: var(--on-accent); mask: var(--mask); }
  .add button::after { position: absolute; inset: 0; }
  /* The pencil opens into a pill with its name. */
  .customize {
    position: absolute; right: 22.5px; bottom: 22.5px; display: flex; align-items: center; justify-content: flex-end;
    width: auto; min-width: 32px; max-width: 32px; height: 32px; padding: 0 8px 0 0; overflow: hidden; transition: max-width .3s ease, padding .3s ease, gap .3s ease;
  }
  .customize::after { flex: none; width: 16px; height: 16px; }
  .customize span { max-width: 0; overflow: hidden; white-space: nowrap; color: var(--on-accent); font-weight: 600; opacity: 0; transition: opacity .3s ease, max-width .3s ease; }
  .customize:is(:hover, :focus-visible) { max-width: calc(30ch + 53.5px); padding: 0 16px; gap: 7.5px; }
  .customize:is(:hover, :focus-visible) span { max-width: 30ch; opacity: 1; }

  @media (prefers-reduced-motion: reduce) { .pin, .more, .customize, .customize span { transition: none !important; } }
</style>
