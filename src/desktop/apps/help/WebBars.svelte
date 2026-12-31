<script lang="ts">
  // WebKitGTK's own scroll bars (ScrollbarThemeAdwaita.cpp), one down and one across. Both show when a page comes, is
  // scrolled or has the pointer move over it, and fade when it rests. Near the pointer a bar is wide. Times are measured.
  import { untrack } from 'svelte';
  import { dragToScroll, slider } from '../adw/scrollbar';

  let { target, zoom, page }: { target: HTMLElement | undefined; /** The target scrolls in zoomed pixels, its bars are never zoomed. */ zoom: number; /** Another one shows the bars. */ page: unknown } = $props();
  const INSET = 7; // at both ends of the slider, once its length is known
  const AXES = [
    { across: false, at: 'scrollTop', all: 'scrollHeight', seen: 'clientHeight' },
    { across: true, at: 'scrollLeft', all: 'scrollWidth', seen: 'clientWidth' },
  ] as const;
  type Axis = (typeof AXES)[number];
  const read = (el: HTMLElement, a: Axis) => ({ scrollTop: el[a.at] * zoom, scrollHeight: el[a.all] * zoom, clientHeight: el[a.seen] * zoom });

  let sizes = $state.raw<ReturnType<typeof read>[]>([]);
  let awake = $state(false);
  let dragged = $state<Axis | null>(null);

  let timer: ReturnType<typeof setTimeout> | undefined;
  function wake() {
    clearTimeout(timer);
    timer = setTimeout(() => (awake = false), awake ? 2000 : 2800); // 2 seconds after it has come
    awake = true;
  }
  $effect(() => {
    void page;
    untrack(wake);
  });

  $effect(() => {
    const el = target;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        sizes = AXES.map((a) => read(el, a));
      });
    };
    const onscroll = () => {
      measure();
      wake();
    };
    el.addEventListener('scroll', onscroll, { passive: true });
    el.addEventListener('pointermove', wake);
    const size = new ResizeObserver(measure);
    for (const box of [el, ...el.children]) size.observe(box);
    return () => {
      el.removeEventListener('scroll', onscroll);
      el.removeEventListener('pointermove', wake);
      size.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  });

  function press(e: PointerEvent, axis: Axis) {
    if (!target || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const [el, bar, m] = [target, e.currentTarget as HTMLElement, read(target, axis)];
    const [box, thumb] = [bar.getBoundingClientRect(), slider(m, 0)!];
    const place = (ev: PointerEvent) => (axis.across ? ev.clientX : ev.clientY);
    const on = place(e) - (axis.across ? box.left : box.top);
    // gtk-primary-button-warps-slider: a press outside the slider jumps there first.
    if (on < thumb.top || on > thumb.top + thumb.length) el[axis.at] = dragToScroll(m.scrollTop, on - thumb.top - thumb.length / 2, m, 0) / zoom;
    const start = { on: place(e), at: el[axis.at] * zoom };
    dragged = axis;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (ev) => (el[axis.at] = dragToScroll(start.at, place(ev) - start.on, m, 0) / zoom);
    bar.onlostpointercapture = () => (dragged = bar.onpointermove = null);
  }
</script>

{#each AXES as axis, i (axis)}
  {@const thumb = sizes[i] && slider(sizes[i], 0)}
  {#if thumb}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scrollbar" class:across={axis.across} class:awake class:dragged={dragged === axis} onpointerleave={wake} onwheel={(e) => target?.scrollBy(e.deltaX, e.deltaY)} onpointerdown={(e) => press(e, axis)}>
      <div class="trough"></div>
      <div class="slider" style:--from="{thumb.top + INSET}px" style:--long="{thumb.length - 2 * INSET}px"></div>
    </div>
  {/if}
{/each}

<style>
  .scrollbar { --ink: 0 0 0; --rim: rgb(255 255 255 / .4); position: absolute; top: 0; right: 0; bottom: 0; z-index: 2; width: 21px; opacity: 0; transition: opacity 3s; }
  :global(:root[data-style='dark']) .scrollbar { --ink: 255 255 255; --rim: rgb(0 0 0 / .2); }
  .awake, .scrollbar:hover, .dragged { opacity: 1; transition-duration: 1.2s; }
  .trough, .slider { position: absolute; border-radius: 99px; outline: 1px solid var(--rim); }
  .trough { inset: 7px 6px 7px auto; width: 8px; opacity: 0; background: rgb(var(--ink) / .1); }
  .slider { top: var(--from); right: 3px; width: 3px; height: var(--long); background: rgb(var(--ink) / .2); }
  .across { top: auto; left: 0; width: auto; height: 21px; }
  .across .trough { inset: auto 7px 6px; width: auto; height: 8px; }
  .across .slider { inset: auto auto 3px var(--from); width: var(--long); height: 3px; }
  .scrollbar:is(:hover, .dragged) .trough { opacity: 1; }
  .scrollbar:is(:hover, .dragged):not(.across) .slider { right: 6px; width: 8px; }
  .across:is(:hover, .dragged) .slider { bottom: 6px; height: 8px; }
  .slider:hover { background: rgb(var(--ink) / .4); }
  .dragged .slider { background: rgb(var(--ink) / .6); }
</style>
