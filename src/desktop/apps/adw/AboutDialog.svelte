<svelte:options css="injected" />

<script lang="ts">
  import { onMount } from 'svelte';
  import { icon as themed } from '../icons';
  import { trapFocus } from '../../shell/focus-trap';
  import { openLayer } from '../../system/layers.svelte';
  import { closesFirst } from '../../wm/window-context';
  import { openUrl } from '../web';
  import Toast from './Toast.svelte';
  import { focusBack, sheet as motion } from './sheet';
  import external from './assets/adw-external-link-symbolic.svg?url';
  import back from './assets/go-previous-symbolic.svg?url';
  import './adw.css';

  // AdwAboutDialog (libadwaita 1.9, adw-about-dialog.ui): a 360px dialog over its window. The main page shows the
  // icon, name, developer and version, then rows; Credits and Legal are pages of an AdwNavigationView (Esc or Alt+Left
  // goes back, Esc on the main page closes). Rows for things this desktop cannot show are insensitive.
  let { name, appIcon, developer, version, releaseNotes = false, website, supportUrl, issueUrl, troubleshooting = true, credits, copyright, license, onclose }: {
    name: string;
    appIcon: string;
    developer: string;
    version: string;
    /** Adds What’s New first, as release-notes from the metainfo does. */
    releaseNotes?: boolean;
    website: string;
    /** Adds Support Questions, as support-url does. */
    supportUrl?: string;
    issueUrl: string;
    /** debug-info: without it there is no Troubleshooting row. */
    troubleshooting?: boolean;
    /** Without any there is no Credits row. */
    credits?: { title: string; people: string[] }[];
    copyright: string;
    license: { name: string; url: string };
    onclose: () => void;
  } = $props();

  const layer = openLayer();
  closesFirst(() => onclose());
  const leave = focusBack();
  let page = $state<'main' | 'credits' | 'legal'>('main');
  let sheet = $state<HTMLElement>();
  const TITLES = { main: '', credits: 'Credits', legal: 'Legal' };

  onMount(() => {
    sheet?.querySelector<HTMLElement>('button, a')?.focus();
    return () => {
      layer.close();
      leave(); // gone at once, with its page
    };
  });

  // The version button copies it, with AdwToast's "Copied to clipboard". Copying again restarts the toast.
  let toast = $state(0);
  let visited = $state(false); // GtkLabel marks a link visited once it is opened
  function copyVersion() {
    navigator.clipboard?.writeText(version).catch(() => {});
    toast++;
  }

  function go(to: typeof page) {
    page = to;
    queueMicrotask(() => sheet?.querySelector<HTMLElement>('.scroll button, .scroll a, .back')?.focus());
  }

  function onkeydown(e: KeyboardEvent) {
    if (!layer.top()) return;
    const backKey = e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft');
    if (!backKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (page !== 'main') go('main');
    else if (e.key === 'Escape') onclose();
  }
</script>

<div class="dialog-host">
  <div class="dimming" in:motion={{ dim: true }} out:motion={{ dim: true }}></div>
  <div bind:this={sheet} in:motion={{}} out:motion={{ leave }} class="sheet" role="dialog" aria-modal="true" aria-label="About" use:trapFocus {onkeydown}>
    <header class="hb">
      {#if page !== 'main'}
        <button class="adw-button flat image back" aria-label="Back" title="Back" onclick={() => go('main')}><span class="sym" style:--icon={`url(${back})`}></span></button>
      {/if}
      <span class="hb-title">{TITLES[page]}</span>
      <button class="close" aria-label="Close" onclick={onclose}><span class="ctl"><span class="sym" style:--icon={`url(${themed('window-close-symbolic')})`}></span></span></button>
    </header>
    <div class="scroll">
      {#if page === 'main'}
        <div class="main">
          <img class="app-icon" src={appIcon} alt="" width="128" height="128" />
          <h2 class="title-1">{name}</h2>
          <p>{developer}</p>
          <button class="adw-button app-version" onclick={copyVersion}>{version}</button>
          <div class="groups">
            <div class="adw-boxed-list">
              {#if releaseNotes}
                <button class="adw-row activatable"><span class="titles">What’s New</span><span class="sym" style:--icon={`url(${themed('go-next-symbolic')})`}></span></button>
              {/if}
              <button class="adw-row activatable" onclick={() => openUrl(website)}><span class="titles">Website</span><span class="sym" style:--icon={`url(${external})`}></span></button>
            </div>
            <div class="adw-boxed-list">
              {#if supportUrl}
                <button class="adw-row activatable" onclick={() => openUrl(supportUrl!)}><span class="titles">Support Questions</span><span class="sym" style:--icon={`url(${external})`}></span></button>
              {/if}
              <button class="adw-row activatable" onclick={() => openUrl(issueUrl)}><span class="titles">Report an Issue</span><span class="sym" style:--icon={`url(${external})`}></span></button>
              {#if troubleshooting}<button class="adw-row activatable"><span class="titles">Troubleshooting</span><span class="sym" style:--icon={`url(${themed('go-next-symbolic')})`}></span></button>{/if}
            </div>
            <div class="adw-boxed-list">
              {#if credits}<button class="adw-row activatable" onclick={() => go('credits')}><span class="titles">Credits</span><span class="sym" style:--icon={`url(${themed('go-next-symbolic')})`}></span></button>{/if}
              <button class="adw-row activatable" onclick={() => go('legal')}><span class="titles">Legal</span><span class="sym" style:--icon={`url(${themed('go-next-symbolic')})`}></span></button>
            </div>
          </div>
        </div>
      {:else if page === 'credits'}
        <div class="subpage">
          {#each credits ?? [] as section (section.title)}
            <div class="adw-group">
              <h3 class="heading">{section.title}</h3>
              <div class="adw-boxed-list">
                {#each section.people as person (person)}<div class="adw-row"><span class="titles">{person}</span></div>{/each}
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="subpage">
          <p class="body">{copyright}<br /><br />This application comes with absolutely no warranty. See the <button class="link" class:visited onclick={() => ((visited = true), openUrl(license.url))}>{license.name}</button> for details.</p>
        </div>
      {/if}
    </div>
    {#if toast}
      {#key toast}<Toast title="Copied to clipboard" ondismiss={() => (toast = 0)} />{/key}
    {/if}
  </div>
</div>

<style>
  /* dialog-host, floating-sheet > dimming / sheet (AdwDialog), dialog.about .main-page / .subpage, .app-version. */
  .dialog-host { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; container-type: size; }
  .dimming { position: absolute; inset: 0; background: rgb(from var(--adw-shade) r g b / calc(alpha * 2)); }
  .sheet {
    position: relative; display: flex; flex-direction: column; width: 360px; max-width: var(--sheet-max-width); max-height: var(--sheet-max-height);
    border-radius: 15px; background: var(--win-bg); color: var(--win-fg); overflow: hidden;
    box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%); outline: 1px solid var(--line); outline-offset: -1px;
    --line: rgb(255 255 255 / 7%);
  }
  /* adw-dialog.c:24: in a window at most 450px wide or 360px tall the dialog is a bottom sheet (adw-bottom-sheet.c). */
  @container (max-width: 450px) or (max-height: 360px) {
    .sheet {
      align-self: end; max-width: 100cqw; max-height: calc(100cqh - 30px - max(0px, 100cqh - 720px) / 8);
      border-radius: 15px 15px 0 0;
      outline: none; box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%),
        inset 0 1px var(--line), inset 1px 0 var(--line), inset -1px 0 var(--line);
    }
    /* flush-left.flush-right: a sheet as wide as the window keeps only its top outline. */
    @container (max-width: 360px) { .sheet { box-shadow: 0 0 14px 2px rgb(0 0 6 / 3%), 0 0 5px 2px rgb(0 0 6 / 10%), 0 0 0 1px rgb(0 0 0 / 5%), inset 0 1px var(--line); } }
  }
  /* dialog.bottom-sheet:not(.narrow) sheet: 30px from each side. */
  @container (min-width: 451px) and (max-height: 360px) { .sheet { margin: 0 30px; max-width: calc(100cqw - 60px); } }
  /* toolbarview > .top-bar headerbar: flat, 46px; the dialog's own close button. */
  .hb { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 46px; padding: 6px; }
  .back { grid-column: 1; justify-self: start; }
  .hb-title { grid-column: 2; font-weight: bold; }
  .close { grid-column: 3; justify-self: end; min-width: 24px; padding: 5px; display: grid; place-items: center; }
  .ctl {
    display: grid; place-items: center; width: 24px; height: 24px; border-radius: 100%;
    background: color-mix(in srgb, currentColor 10%, transparent); /* the inset ring is high-contrast only */
  }
  .close:focus-visible { outline: none; } /* the ring goes on its circle, as GTK's focus-visible says */
  :global(:root[data-focus-ring]) .close:focus .ctl { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); }
  .close:hover .ctl { background: color-mix(in srgb, currentColor 15%, transparent); }
  .scroll { flex: 1; min-height: 0; overflow: auto; }
  .main { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 12px; text-align: center; }
  .app-icon { filter: drop-shadow(0 1px 12px rgb(0 0 6 / 5%)) drop-shadow(0 1px rgb(0 0 6 / 30%)); }
  .title-1 { margin: 0; font-size: 181%; font-weight: 800; }
  p { margin: 0; }
  .app-version { margin-top: 3px; min-height: 30px; padding: 3px 18px; border-radius: 999px; color: var(--adw-accent); } /* GTK min-height 24 + padding */
  .groups { align-self: stretch; display: flex; flex-direction: column; gap: 18px; margin: 18px 0 6px; text-align: left; }
  .subpage { display: flex; flex-direction: column; gap: 18px; margin: 18px 12px; }
  .heading { margin: 0; font-size: 1em; }
  .body { line-height: 1.4; }
  /* libadwaita's link: a GtkLabel link has no hover tooltip without a title (gtklabel.c), so not an <a> */
  /* Yaru's $link_color: --yaru-link-color, and visited mixes 80% of it with the window text. */
  .link { all: unset; color: var(--adw-link); text-decoration: underline; cursor: pointer; }
  .link:hover { color: hsl(from var(--adw-link) h calc(s * 1.1) calc(l * 1.1)); }
  .link.visited { color: color-mix(in srgb, var(--adw-link) 80%, var(--win-fg)); }
  .link:active { color: var(--adw-link); }
  .link:focus-visible { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
</style>
