<svelte:options css="injected" />

<script lang="ts" module>
  import { getContext, setContext } from 'svelte';

  /** The split view a panel sits in. Collapsed, its first page has a button back to the list. */
  export type Panes = { readonly collapsed: boolean; toList: () => void; dialogs?: Snippet /* over both panes */ };
  const KEY = Symbol('panes');
  export const providePanes = (panes: Panes) => setContext(KEY, panes);
</script>

<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { TransitionConfig } from 'svelte/transition';
  import back from '../adw/assets/go-previous-symbolic.svg?url';
  import HeaderBar from '../adw/HeaderBar.svelte';

  // AdwNavigationPage: a header bar over its content. With onback it is pushed on top of the page before it.
  let { title: name, subtitle, header, start: leading, end: trailing, controls = true, from = 'Settings', covered = false, tight = false, width = $bindable(0), dialogs, onback, children }: {
    title: string;
    subtitle?: string;
    /** A title widget in place of the title. */
    header?: Snippet;
    /** In place of the button back. */
    start?: Snippet;
    end?: Snippet;
    controls?: boolean;
    /** The title of the page a pushed one goes back to. */
    from?: string;
    /** Another page is on top. */
    covered?: boolean;
    /** There is a second top bar, such as a search bar, under the header (.collapse-spacing). */
    tight?: boolean;
    width?: number;
    /** The page's dialogs, drawn over the whole window. */
    dialogs?: Snippet;
    onback?: () => void;
    children?: Snippet;
  } = $props();

  const panes = getContext<Panes>(KEY);
  let nameWidth = $state(0);
  let subtitleWidth = $state(0);
  let headerWidth = $state(0);
  let root = $state<HTMLElement>();
  $effect(() => {
    if (!dialogs) return;
    const own = dialogs;
    panes.dialogs = own;
    // A page that slid away ends after the one under it has put its own here.
    return () => {
      if (panes.dialogs === own) panes.dialogs = undefined;
    };
  });
  const goBack = $derived(onback ?? (panes.collapsed ? panes.toList : undefined));

  onMount(() => {
    if (onback) root!.querySelector<HTMLElement>('button')!.focus({ preventScroll: true });
  });
  // The page under a pushed one gives the focus back to where it was.
  let last: HTMLElement | null = null;
  $effect.pre(() => {
    if (covered) last = document.activeElement as HTMLElement | null;
    else if (last) {
      const to = last;
      last = null;
      void tick().then(() => to.isConnected && to.focus({ preventScroll: true }));
    }
  });

  /** The spring: stiffness 1000, mass 1, critically damped. */
  const spring = (t: number) => 1 - (1 + 9.49 * t) * Math.exp(-9.49 * t);
  function slide(_: Element, __: unknown, { direction }: { direction: 'in' | 'out' | 'both' }): TransitionConfig {
    if (!onback || prefersReducedMotion.current) return { duration: 0 };
    return { duration: 300, css: (t, u) => `transform: translateX(${100 * (direction === 'out' ? spring(u) : 1 - spring(t))}%)` };
  }
  function onkeydown(e: KeyboardEvent) {
    if (!onback || !(e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft'))) return;
    e.preventDefault();
    e.stopPropagation();
    onback();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="panel" class:tight class:pushed={onback} inert={covered} bind:this={root} bind:clientWidth={width} {onkeydown} in:slide out:slide>
  <HeaderBar flat {controls} natural={header ? headerWidth : Math.max(nameWidth, subtitleWidth) + 24}>
    {#snippet start()}
      {#if leading}{@render leading()}{:else if goBack}
        <button class="adw-button flat image" aria-label="Back" title={onback ? from : 'Settings'} onclick={goBack}>
          <span class="sym" style:--icon={`url(${back})`}></span>
        </button>
      {/if}
    {/snippet}
    {#snippet title()}
      {#if header}<div class="widget"><div bind:offsetWidth={headerWidth}>{@render header()}</div></div>{:else}
        <span class="title"><span bind:offsetWidth={nameWidth}>{name}</span></span>
        {#if subtitle}<span class="title subtitle"><span bind:offsetWidth={subtitleWidth}>{subtitle}</span></span>{/if}
      {/if}
    {/snippet}
    {#snippet end()}{@render trailing?.()}{/snippet}
  </HeaderBar>
  {@render children?.()}
</div>

<style>
  .panel { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .pushed { position: absolute; inset: 0; z-index: 2; background: var(--win-bg); }
  /* navigation-view > shadow, beside the page while it moves. */
  .pushed::before {
    content: ''; position: absolute; inset: 0 100% 0 auto; width: 56px; pointer-events: none;
    background: linear-gradient(to left, color-mix(in srgb, var(--adw-shade) 70%, transparent), color-mix(in srgb, var(--adw-shade) 14%, transparent) 40px, transparent 56px);
  }
  .tight > :global(.headerbar.flat) { min-height: 40px; padding-block: 3px; margin-top: 3px; }
  .title > span { display: inline-block; } /* an inline box does not tell when its width changes */
  .widget { display: flex; overflow: hidden; }
  .widget > div { flex: none; }
  .title { display: block; text-align: center; padding: 0 12px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .subtitle { font-size: .8333em; font-weight: normal; opacity: .55; }
</style>
