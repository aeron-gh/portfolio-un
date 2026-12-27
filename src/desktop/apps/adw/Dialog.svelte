<svelte:options css="injected" />

<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { icon } from '../icons';
  import { trapFocus } from '../../shell/focus-trap';
  import { openLayer } from '../../system/layers.svelte';
  import { closesFirst } from '../../wm/window-context';
  import './adw.css';
  import previous from './assets/go-previous-symbolic.svg?url';
  import { focusBack, sheet as motion } from './sheet';
  import { slide } from './slide';

  // AdwDialog (libadwaita 1.9): a floating sheet over its window, under a flat header with its title and a close button.
  // Esc closes it, and the focus goes back where it was.
  let { title, width, height, hold = false, start, end, closes = !end, header, bar, raised = false, view = false, page = null, onclose, children }: {
    title: string;
    width: number;
    /** content-height, when it is set. */
    height?: number;
    /** Not follows-content-size: the height it opens with stays, whatever comes and goes inside. */
    hold?: boolean;
    /** Buttons at the header's start. */
    start?: Snippet;
    /** Buttons at its end in place of Close, such as the one that accepts. */
    end?: Snippet;
    /** Close is there too. */
    closes?: boolean;
    /** A title-widget in place of the title, such as a view switcher. */
    header?: Snippet;
    /** A second top bar under the header, such as a search bar. */
    bar?: Snippet;
    /** A line under the header (top-bar-style). */
    raised?: boolean;
    /** The background of a list (.view). */
    view?: boolean;
    /** A page pushed on top of the dialog's own (AdwNavigationView). */
    page?: { title: string; content: Snippet; onback: () => void } | null;
    onclose: () => void;
    children: Snippet;
  } = $props();

  const layer = openLayer();
  closesFirst(() => onclose());
  const leave = focusBack({ preventScroll: true });
  let sheet = $state<HTMLElement>();
  let [room, wide, tall] = $state([0, 0, 0]);

  /** focus-widget: the entry or the first control of the content, not the close button that comes first here. */
  const first = () => (sheet?.querySelector<HTMLElement>('input, [data-first]') ?? sheet?.querySelector<HTMLElement>('button:not(:disabled)'))?.focus();
  onMount(() => {
    if (hold) sheet!.style.height = `${sheet!.offsetHeight}px`;
    first();
    return () => {
      layer.close();
      leave(); // gone at once, with its page
    };
  });

  // The focus goes to the page's Back, and after it to the search (cc-keyboard-shortcut-dialog.c:384).
  let pushed = false;
  $effect(() => {
    if (pushed && !page) first();
    pushed = !!page;
  });
  const focus = (el: HTMLElement) => el.focus({ preventScroll: true });

  function onkeydown(e: KeyboardEvent) {
    e.stopPropagation(); // the window's shortcuts stop at a modal dialog
    if (!layer.top()) return;
    if (page && (e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft'))) page.onback();
    else if (e.key === 'Escape') onclose();
    else return;
    e.preventDefault();
  }
</script>

{#snippet closer()}
  <button class="close" aria-label="Close" title="Close" onclick={onclose}>
    <span class="ctl"><span class="sym" style:--icon={`url(${icon('window-close-symbolic')})`}></span></span>
  </button>
{/snippet}

<!-- When the control with the focus goes away, as a deleted row does, the page itself gets the keys. -->
<svelte:window onkeydown={(e) => document.activeElement === document.body && onkeydown(e)} />

<div class="dialog-host" bind:clientHeight={room} bind:clientWidth={wide}>
  <div class="dimming" in:motion={{ dim: true }} out:motion={{ dim: true }}></div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div bind:this={sheet} in:motion={{}} out:motion={{ leave }} class="sheet" class:view class:flush={width >= wide} role="dialog" aria-modal="true" aria-label={title} style:width="{width}px" style:height={height && `${height}px`} style:--half={(room - tall) % 2 ? '.5px' : undefined} bind:offsetHeight={tall} use:trapFocus {onkeydown}>
    <div class="main" inert={!!page}>
      <header class="hb" class:collapse={bar} class:raised>
        {#if start}<span class="hb-start">{@render start()}</span>{/if}
        {#if header}<span class="hb-title">{@render header()}</span>{:else}<span class="hb-title">{title}</span>{/if}
        {#if end}<span class="hb-end">{@render end()}{#if closes}{@render closer()}{/if}</span>{:else}{@render closer()}{/if}
      </header>
      {#if bar}<div class="bar">{@render bar()}</div>{/if}
      {@render children()}
    </div>
    {#if page}
      <div class="page" in:slide out:slide>
        <header class="hb">
          <span class="hb-start"><button class="adw-button flat image" aria-label="Back" title={title} onclick={page.onback} {@attach focus}><span class="sym" style:--icon={`url(${previous})`}></span></button></span>
          <span class="hb-title">{page.title}</span>
          {@render closer()}
        </header>
        {@render page.content()}
      </div>
    {/if}
  </div>
</div>

<style>
  /* dialog-host, floating-sheet > dimming / sheet (libadwaita 1.9). */
  .dialog-host { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; container-type: size; }
  .dimming { position: absolute; inset: 0; background: rgb(from var(--adw-shade) r g b / calc(alpha * 2)); }
  .sheet {
    position: relative; top: var(--half, 0); /* round() in adw-floating-sheet.c */ display: flex; flex-direction: column; max-width: var(--sheet-max-width); max-height: var(--sheet-max-height); overflow: auto;
    container-type: inline-size; /* its width is always set, so pages inside can clamp to it */
    border-radius: 15px; background: var(--win-bg); color: var(--win-fg); /* dialog.background sheet: window colours */
    box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%);
    --line: rgb(255 255 255 / 7%); --edge: inset 0 0 0 1px var(--line);
  }
  /* The sheet's outline, over a page that slides in too. */
  .sheet::after { content: ''; position: absolute; inset: 0; z-index: 3; border-radius: inherit; pointer-events: none; box-shadow: var(--edge); }
  .view { background: var(--view-bg); }
  .main { display: contents; }
  .page { display: flex; flex-direction: column; position: absolute; inset: 0; z-index: 2; background: var(--win-bg); box-shadow: 0 0 24px var(--adw-shade); }
  /* adw-dialog.c:24: in a window at most 450px wide or 360px tall the dialog is a bottom sheet (adw-bottom-sheet.c). */
  @container (max-width: 450px) or (max-height: 360px) {
    .sheet {
      align-self: end; top: 0; max-width: 100cqw; max-height: calc(100cqh - 30px - max(0px, 100cqh - 720px) / 8);
      border-radius: 15px 15px 0 0;
      --edge: inset 0 1px var(--line), inset 1px 0 var(--line), inset -1px 0 var(--line);
    }
    .flush { --edge: inset 0 1px var(--line); } /* as wide as the window */
  }
  /* dialog.bottom-sheet:not(.narrow) sheet: 30px from each side. */
  @container (min-width: 451px) and (max-height: 360px) { .sheet { margin: 0 30px; max-width: calc(100cqw - 60px); --edge: inset 0 1px var(--line), inset 1px 0 var(--line), inset -1px 0 var(--line); } }
  /* toolbarview > .top-bar headerbar: flat, 46px; the window button in its small round style. */
  .hb { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 46px; padding: 6px; }
  .hb.raised { position: relative; z-index: 1; background: var(--hb-bg); box-shadow: 0 1px color-mix(in srgb, var(--adw-shade) 75%, transparent), 0 2px 4px color-mix(in srgb, var(--adw-shade) 75%, transparent); }
  :global(.window.backdrop) .hb.raised { background: none; }
  .hb-start { grid-row: 1; display: flex; gap: 6px; }
  .hb-end { grid-row: 1; grid-column: 3; justify-self: end; display: flex; align-items: center; gap: 6px; }
  .hb-title { grid-row: 1; grid-column: 2; font-weight: bold; }
  /* .collapse-spacing: with two top bars the header is 40px, and each bar has 3px above and below. */
  .hb.collapse { min-height: 40px; padding-block: 3px; margin-top: 3px; }
  .bar { flex: none; display: flex; justify-content: center; padding: 3px 6px; margin-bottom: 3px; }
  .close { grid-row: 1; grid-column: 3; justify-self: end; min-width: 24px; padding: 5px; display: grid; place-items: center; }
  .ctl { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 100%; background: color-mix(in srgb, currentColor 10%, transparent); }
  .close:focus-visible { outline: none; } /* the ring goes on its circle, as GTK's focus-visible says */
  :global(:root[data-focus-ring]) .close:focus .ctl { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); }
  .close:hover .ctl { background: color-mix(in srgb, currentColor 15%, transparent); }
</style>
