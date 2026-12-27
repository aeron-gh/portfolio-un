<svelte:options css="injected" />

<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { icon as themed } from '../icons';
  import { trapFocus } from '../../shell/focus-trap';
  import { openLayer } from '../../system/layers.svelte';
  import { closesFirst } from '../../wm/window-context';
  import '../adw/adw.css';
  import { focusBack, sheet as motion } from '../adw/sheet';
  import { sym } from './icons';
  import Properties from './Properties.svelte';

  // nautilus_properties_present_dialog: an AdwDialog over its window, 480px wide, whose main page has a button that
  // pops it out into a window of its own (popout_window_clicked).
  let { winId, paths, recent, onpopout, onclose }: {
    /** The Files window it is over. */
    winId: string;
    paths: string[];
    /** Opened from Recent. */
    recent: boolean;
    /** With the height its content wants. */
    onpopout: (height: number) => void;
    onclose: () => void;
  } = $props();

  const layer = openLayer();
  closesFirst(() => onclose());
  const leave = focusBack({ preventScroll: true });
  let sheet = $state<HTMLElement>();

  onMount(() => {
    sheet?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
    return () => {
      layer.close();
      leave(); // gone at once, with its page
    };
  });

  function popout() {
    const bar = sheet?.querySelector<HTMLElement>('.hb');
    const scroll = sheet?.querySelector<HTMLElement>('.scroll');
    onpopout((bar?.offsetHeight ?? 0) + (scroll?.scrollHeight ?? 0));
  }
</script>

{#snippet bar(start: Snippet, title: Snippet, page: 'main' | 'permissions')}
  <header class="hb">
    <div class="start">{@render start()}</div>
    <div class="title">{@render title()}</div>
    <div class="end">
      {#if page === 'main'}
        <!-- popout_button has no tooltip; the name is only for screen readers, and is this desktop's own. -->
        <button class="adw-button flat image" aria-label="Open in Window" onclick={popout}>
          <span class="sym" style:--icon={`url(${sym('external-link-symbolic')})`}></span>
        </button>
      {/if}
      <button class="close" aria-label="Close" title="Close" onclick={onclose}><span class="ctl"><span class="sym" style:--icon={`url(${themed('window-close-symbolic')})`}></span></span></button>
    </div>
  </header>
{/snippet}

<div class="dialog-host">
  <div class="dimming" in:motion={{ dim: true }} out:motion={{ dim: true }}></div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div bind:this={sheet} in:motion={{}} out:motion={{ leave }} class="sheet" role="dialog" aria-modal="true" aria-label="Properties" tabindex="-1" use:trapFocus onkeydown={(e) => e.stopPropagation()}>
    <Properties {winId} {paths} {recent} {bar} active={() => layer.top()} onescape={onclose} onempty={onclose} />
  </div>
</div>

<style>
  /* dialog-host, floating-sheet > dimming / sheet (AdwDialog) */
  .dialog-host { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; container-type: size; }
  .dimming { position: absolute; inset: 0; background: rgb(from var(--adw-shade) r g b / calc(alpha * 2)); }
  .sheet {
    --properties-bg: var(--win-bg); /* dialog.background sheet: only alerts use dialog_bg */
    position: relative; display: flex; flex-direction: column; width: 480px; max-width: var(--sheet-max-width); max-height: var(--sheet-max-height);
    border-radius: 15px; background: var(--properties-bg); color: var(--win-fg); overflow: hidden;
    box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%);
    --edge: inset 0 0 0 1px rgb(255 255 255 / 7%);
  }
  /* The sheet's outline, over a page that slides in too. In a bottom sheet it is only at the top. */
  .sheet::after { content: ''; position: absolute; inset: 0; z-index: 3; border-radius: inherit; pointer-events: none; box-shadow: var(--edge); }
  /* adw-dialog.c:24: in a window at most 450px wide or 360px tall the dialog is a bottom sheet (adw-bottom-sheet.c). */
  @container (max-width: 450px) or (max-height: 360px) {
    .sheet { align-self: end; max-width: 100cqw; max-height: calc(100cqh - 30px - max(0px, 100cqh - 720px) / 8); border-radius: 15px 15px 0 0; --edge: inset 0 1px rgb(255 255 255 / 7%); }
  }
  /* dialog.bottom-sheet:not(.narrow) sheet: 30px from each side. */
  @container (min-width: 451px) and (max-height: 360px) { .sheet { margin: 0 30px; max-width: calc(100cqw - 60px); } }
  /* toolbarview > .top-bar headerbar: flat, 46px; show-title is off on the main page. */
  .hb { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 46px; padding: 6px; }
  .start { justify-self: start; align-self: stretch; display: flex; }
  .end { justify-self: end; display: flex; align-items: center; gap: 6px; }
  .close { min-width: 24px; padding: 5px; display: grid; place-items: center; }
  .ctl {
    display: grid; place-items: center; width: 24px; height: 24px; border-radius: 100%;
    background: color-mix(in srgb, currentColor 10%, transparent); /* the inset ring is high-contrast only */
  }
  .close:hover .ctl { background: color-mix(in srgb, currentColor 15%, transparent); }
</style>
