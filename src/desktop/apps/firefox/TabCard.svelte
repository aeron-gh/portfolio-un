<svelte:options css="injected" />

<script lang="ts">
  // The card under a tab the pointer rests on, or a folded group's tabs (tab-hover-preview.mjs, tab-hover-preview.css)
  import { untrack } from 'svelte';
  import globe from './icons/defaultFavicon.svg?url';
  import { rows } from './Panel.svelte';
  import { tabsOf, type Browser } from './session.svelte';
  import { labelFor } from './url';

  let { b, strip, pages, blocked }: {
    b: Browser; strip: HTMLElement; pages: Record<number, HTMLElement>;
    blocked: boolean; // a menu or a panel is open
  } = $props();
  const WIDTH = 280;
  const PICTURE = 246; // the page's width in the card, without the border
  let over: number | null = null; // the tab under the pointer
  let target = $state<number | null>(null); // the tab or the folded group it is about
  let open = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let warm = 0; // until then the next card opens at once
  let at = $state({ left: 0, top: 0 });
  let card = $state<HTMLElement>();
  const tab = $derived(b.tabs.find((t) => t.id === target));
  const group = $derived(b.tabs.find((t) => t.group?.id === target && t.group?.folded)?.group);

  function hide(): void {
    clearTimeout(timer);
    timer = undefined;
    open = false;
    target = null;
    warm = performance.now() + 300; // ZERO_DELAY_ACTIVATION_TIME
  }
  function hover(id: number | null): void {
    if (id === over) return;
    over = id;
    if (id === null) return hide();
    if (blocked || strip.closest('.window.backdrop')) return;
    target = id; // an open card moves over, and a running timer keeps its time
    if (!open) timer ??= setTimeout(() => ((timer = undefined), (open = true)), performance.now() < warm ? 0 : 500); // ui.tooltip.delay_ms
  }
  /** The pointer may go from a group's name into its list and back. */
  const leave = (e: PointerEvent, to?: Element | null) => void (group && to?.contains(e.relatedTarget as Node) || hover(null));
  $effect(() => {
    const onover = (e: Event) => {
      const { tab, group } = (e.target as Element).closest<HTMLElement>('.tab, [data-group]')?.dataset ?? {};
      hover(+(tab ?? group ?? 0) || null);
    };
    const onleave = (e: PointerEvent) => leave(e, card);
    strip.addEventListener('pointerover', onover);
    strip.addEventListener('pointerleave', onleave);
    return () => {
      clearTimeout(timer);
      strip.removeEventListener('pointerover', onover);
      strip.removeEventListener('pointerleave', onleave);
    };
  });
  // Another tab in front, a menu, or the tab gone: the card closes until the pointer leaves the tab.
  $effect(() => {
    void [b.active, blocked, b.tabs.length, b.tabs.map((t) => t.group?.folded)];
    untrack(hide);
  });

  $effect(() => {
    if (!open || !(tab || group)) return;
    const r = strip.querySelector(`[data-${tab ? 'tab' : 'group'}="${target}"]`)!.getBoundingClientRect();
    const left = Math.max(0, Math.min(Math.round(r.left) - (tab ? 0 : 16), innerWidth - (tab ? WIDTH : card!.offsetWidth)));
    const top = Math.round(r.bottom);
    at = { left, top }; // never read here, or this effect would run itself again
    if (!card!.matches(':popover-open')) card!.showPopover(); // the top layer: a real card is not cut off at its window's edge
    return !tab || tab.id === b.active ? undefined : shrink(pages[tab.id], left + 17, top + 53);
  });

  // No page may take a picture of another site, so the hidden page itself is shown small on the card.
  function shrink(page: HTMLElement, left: number, top: number): () => void {
    const { width, height } = page.getBoundingClientRect();
    const scale = PICTURE / width;
    page.popover = 'manual';
    page.style.cssText = `position:fixed;inset:auto;left:${left}px;top:${top}px;width:${width}px;height:${height}px;margin:0;padding:0;border:0;`
      + `color:inherit;background:none;visibility:visible;pointer-events:none;transform-origin:0 0;transform:scale(${scale});`
      + `clip-path:inset(0 0 ${Math.max(0, height - width / 2)}px round ${11 / scale}px)`; // the top half as high as it is wide
    page.showPopover();
    page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' }); // tab-hover-preview-fadein
    return () => {
      page.hidePopover();
      page.removeAttribute('popover');
      page.removeAttribute('style');
    };
  }
  const address = (url: string) => (url.startsWith('about:') ? url : new URL(url).hostname.replace(/^www\./, ''));
</script>

{#if open && tab}
  <div class="card" role="tooltip" popover="manual" bind:this={card} style:left="{at.left}px" style:top="{at.top}px">
    <div class="text">
      <div class="title">{tab.title || labelFor(tab.url)}</div>
      <div class="address">{address(tab.url)}</div>
    </div>
    {#if tab.id !== b.active}<div class="picture"></div>{/if}
  </div>
{:else if open && group}
  <div class="card list fx-panel" role="menu" tabindex="-1" popover="manual" bind:this={card} style:left="{at.left}px" style:top="{at.top}px" onpointerleave={(e) => leave(e, strip.querySelector(`[data-group="${target}"]`))}>
    {@render rows(tabsOf(b, group).map((t) => ({ label: t.title || labelFor(t.url), img: t.icon, icon: globe, bold: t.id === b.active, run: () => (b.active = t.id) })), hide)}
  </div>
{/if}

<style>
  .card {
    position: fixed; inset: auto; width: 280px; box-sizing: border-box; margin: 0; padding: 7.3333px 14.6667px 14.6667px; overflow: hidden; pointer-events: none;
    background: var(--field-focus-bg); color: var(--field-focus-text); border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
    border-radius: 16px; box-shadow: 0 0 4px hsl(0 0% 0% / .2); font: 14.6667px var(--font); line-height: 18px;
    animation: show 150ms cubic-bezier(.2, 0, 0, 1);
  }
  .list { width: max-content; max-width: 30em; padding: 8px 0; border-radius: 24px; pointer-events: auto; }
  .list :global(.item) { border: 1px solid transparent; }
  @keyframes show { from { opacity: 0; transform: translateY(-4px) scale(.96); } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
  .text { margin: 0 7.3333px; }
  .title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font-weight: 600; }
  .address { min-height: 18px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: color-mix(in srgb, currentColor 69%, transparent); }
  .picture { box-sizing: border-box; height: 125.3333px; margin-top: 7.3333px; border: 1px solid color-mix(in srgb, currentColor 24%, transparent); border-radius: 12px; }
</style>
