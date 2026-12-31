<svelte:options css="injected" />

<script lang="ts" module>
  import mono from './fonts/dejavu-sans-mono.woff2?url&no-inline';
  import monoBold from './fonts/dejavu-sans-mono-bold.woff2?url&no-inline';
  import symbols from './fonts/dejavu-sans-symbols.woff2?url&no-inline';
  import symbolsBold from './fonts/dejavu-sans-symbols-bold.woff2?url&no-inline';

  // yelp-settings.c asks for "Monospace": DejaVu Sans Mono on Ubuntu. DejaVu Sans has the signs Ubuntu Sans lacks.
  const signs = { unicodeRange: 'U+2190-2193, U+2236, U+22EE, U+2303, U+2318, U+25B8' };
  for (const [name, regular, bold, only] of [['Help Mono', mono, monoBold, {}], ['Help Symbols', symbols, symbolsBold, signs]] as const) {
    document.fonts.add(new FontFace(name, `url(${regular})`, only)).add(new FontFace(name, `url(${bold})`, { ...only, weight: 'bold' }));
  }
</script>

<script lang="ts">
  // One page of the guide, with the stylesheet Yelp gives it. That sheet is for a whole document, so a shadow root keeps
  // it and the desktop's apart. The functions below stand in for the page's own scripts (yelp-xsl's ui.js and media.js).
  import { onMount } from 'svelte';
  import { BASE } from './book';
  import fail from './icons/computer-fail-symbolic.svg?url';
  import question from './icons/dialog-question-symbolic.svg?url';

  export type Spot = { link?: string; image?: string; selection?: string; x: number; y: number };
  let { entry, style, dark, zoom, find, label, name, scroller = $bindable(), onlink, onmenu }: {
    /** The page, and where to start: a section, or how far it was scrolled before. */
    entry: { html: string; hash: string; scroll: number };
    style: string;
    dark: boolean;
    zoom: number;
    /** Find in Page: every match is marked, the at-th is the current one. */
    find: { text: string; at: number } | null;
    label: string;
    /** For ::highlight(), which is one list for the whole document. */
    name: string;
    scroller?: HTMLElement;
    onlink: (href: string) => void;
    onmenu: (spot: Spot) => void;
  } = $props();

  let host = $state<HTMLElement>();
  let body = $state<HTMLElement>();

  onMount(() => {
    const root = host!.attachShadow({ mode: 'open', delegatesFocus: true });
    root.innerHTML = `<style>${style}
      .view { zoom: var(--zoom); position: absolute; inset: 0; overflow: auto; scrollbar-width: none; container-type: size; outline: none; user-select: text; cursor: auto; background: var(--view); }
      .body { font: 400 14px/normal 'Help Symbols', var(--font); --mono: 'Help Mono', monospace; text-rendering: geometricPrecision; /* Chromium rounds glyph widths, WebKit does not */ }
      /* ponytail: right at 100 %. With exact widths Chromium draws these sizes 1px higher than WebKit. */
      .hgroup:not(footer *) > h2 .title, h3.title .title, .ex-gnome-top-title, .ex-gnome-tiles-title, a.linkdiv .title { position: relative; top: 1px; }
      ol > li::marker { content: counter(list-item) '.\\a0\\a0'; } /* WebKit's gap after the number */
      ol > li:has(> .note:first-child)::before { content: '\\a0'; display: block; } /* WebKit's number stands alone over a box */
      td, th { box-sizing: border-box; }
      a.ex-gnome-top:hover, a.ex-gnome-tile:hover { box-shadow: none; } /* WebKit does not draw a shadow that comes with hover */
      pre, pre code { font-family: var(--mono); }
      a { cursor: pointer; } a, img { -webkit-user-drag: none; }
      ::selection { background: var(--picked); }
      ::highlight(${name}) { background: #ff0; color: inherit; }
      ::highlight(${name}-now) { background: var(--found); }
    </style><div class="view" tabindex="0" role="document"><div class="body"></div></div>`;
    scroller = root.querySelector<HTMLElement>('.view')!;
    body = root.querySelector<HTMLElement>('.body')!;
    root.addEventListener('click', click as EventListener);
    root.addEventListener('auxclick', (e) => (e.target as Element).closest('a') && e.preventDefault());
    const resized = new ResizeObserver(fit);
    for (const box of [scroller, body]) resized.observe(box); // the page's own size also changes with its fonts and folds
    return () => {
      resized.disconnect();
      for (const h of [name, `${name}-now`]) CSS.highlights?.delete(h);
    };
  });

  $effect(() => {
    if (!body || !scroller) return;
    const held = host!.shadowRoot!.activeElement; // the link that was followed goes away with its page
    body.innerHTML = entry.html.replaceAll('src="figures/', `src="${BASE}figures/`);
    for (const el of body.querySelectorAll('.ui-expander')) {
      const closed = el.querySelector(':scope > .yelp-data')?.getAttribute('data-yelp-expanded') === 'false';
      el.classList.add(closed ? 'ui-expander-c' : 'ui-expander-e');
    }
    for (const img of body.querySelectorAll<HTMLImageElement>('.figure img')) img.onload = fit;
    if (held) scroller.focus({ preventScroll: true });
    fit();
    scroller.scrollTop = entry.scroll;
    if (entry.hash && !entry.scroll) reveal(entry.hash);
  });
  $effect(() => scroller?.setAttribute('aria-label', label));

  /** ui.js: the section opens when it is folded, comes into view and hops. */
  function reveal(id: string) {
    const el = body!.querySelector(`#${CSS.escape(id)}`);
    if (!el) return;
    for (let up = el.closest('.ui-expander-c'); up; up = up.parentElement?.closest('.ui-expander-c') ?? null) up.classList.replace('ui-expander-c', 'ui-expander-e');
    el.scrollIntoView();
    el.classList.remove('yelp-hash-highlight');
    void (el as HTMLElement).offsetWidth; // starts the animation again
    el.classList.add('yelp-hash-highlight');
  }

  function fit() {
    figures();
    tables();
  }

  /** AutoTableLayout.cpp: a column gets its share of the width by its longest line. Chromium shares it out differently. */
  function tables() {
    const at = scroller!.scrollTop; // measuring makes the page shorter for a moment
    for (const table of body?.querySelectorAll('table') ?? []) {
      const cells = [...table.rows[0].cells];
      const set = (width: string, columns?: number[]) => {
        Object.assign(table.style, { width, tableLayout: columns ? 'fixed' : '' });
        cells.forEach((cell, i) => (cell.style.width = columns ? `${columns[i]}px` : ''));
        return cells.map((cell) => parseFloat(getComputedStyle(cell).width)); // its rectangle is smaller while the window opens
      };
      const least = set('0');
      let room = table.parentElement!.clientWidth; // now, as a long table stretches its parent
      const most = set('max-content');
      const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
      let rest = sum(most);
      if (rest <= room || sum(least) >= room) {
        set('');
        continue;
      }
      const columns = most.map((long, i) => {
        const width = Math.max(least[i], (room * long) / rest);
        [room, rest] = [room - width, rest - long];
        return width;
      });
      set(`${sum(columns)}px`, columns);
    }
    scroller!.scrollTop = at;
  }

  /** media.js: a figure wider than the page is shrunk to it, and has a button to see it in full. */
  function figures() {
    for (const figure of body?.querySelectorAll('.figure') ?? []) {
      const [img, button] = [figure.querySelector('img'), figure.querySelector<HTMLElement>('.figure-zoom')];
      const room = img?.closest<HTMLElement>('div.media')?.offsetWidth;
      if (!img || !button || !room) continue;
      const full = Number(img.dataset.full ??= String(img.getAttribute('width') ?? img.naturalWidth));
      if (!full) continue;
      button.style.display = full > room ? 'block' : 'none';
      img.removeAttribute('height');
      img.width = full > room && !button.classList.contains('figure-zoomed') ? room : full;
    }
  }

  function click(e: MouseEvent) {
    const at = e.target as Element;
    const [link, title] = [at.closest('a'), at.closest('.ui-expander > .inner > .hgroup, .ui-expander > .inner > .title')];
    if (link) {
      e.preventDefault();
      if (!link.classList.contains('figure-zoom')) return onlink(link.getAttribute('href') ?? '');
      link.classList.toggle('figure-zoomed');
      figures();
    } else if (title) {
      const folded = title.closest('.ui-expander')!;
      folded.classList.toggle('ui-expander-c');
      folded.classList.toggle('ui-expander-e');
    }
  }

  function oncontextmenu(e: MouseEvent) {
    e.preventDefault();
    const at = e.composedPath()[0] as Element;
    const root = host!.shadowRoot as ShadowRoot & { getSelection?: () => Selection | null };
    const picked = (root.getSelection?.() ?? getSelection())?.toString();
    onmenu({ link: at.closest?.('a')?.getAttribute('href') ?? undefined, image: at instanceof HTMLImageElement ? at.src : undefined, selection: picked || undefined, x: e.clientX, y: e.clientY });
  }

  // ---- Find in Page: webkit_find_controller_search, without regard to case, round and round ----
  const BLOCK = 'p, li, div, h1, h2, h3, td, th, dt, dd, pre, .ex-gnome-top-title, .ex-gnome-top-desc, .ex-gnome-tiles-title, .ex-gnome-tiles-desc';
  function ranges(text: string): Range[] {
    const nodes: { node: Text; from: number }[] = [];
    let [all, last] = ['', null as Element | null];
    for (const walk = document.createTreeWalker(body!, NodeFilter.SHOW_TEXT); walk.nextNode(); ) {
      const node = walk.currentNode as Text;
      if (node.parentElement!.checkVisibility() === false) continue;
      const block = node.parentElement!.closest(BLOCK);
      if (block !== last) [all, last] = [`${all}\n`, block]; // words of two paragraphs are never one match
      nodes.push({ node, from: all.length });
      all += node.data;
    }
    const place = (at: number, end: boolean) => {
      const n = nodes.findLast((x) => (end ? x.from < at : x.from <= at))!;
      return [n.node, at - n.from] as const;
    };
    const found: Range[] = [];
    const [hay, needle] = [all.toLowerCase(), text.toLowerCase()];
    for (let i = hay.indexOf(needle); i >= 0 && found.length < 1000; i = hay.indexOf(needle, i + needle.length)) { // MAX_FIND_MATCHES
      const range = new Range();
      range.setStart(...place(i, false));
      range.setEnd(...place(i + needle.length, true));
      found.push(range);
    }
    return found;
  }
  let hits = $state.raw<Range[]>([]);
  $effect(() => {
    void entry;
    hits = body && find?.text ? ranges(find.text) : [];
  });
  $effect(() => {
    if (!CSS.highlights || !scroller) return;
    const now = hits.length ? hits[(((find?.at ?? 0) % hits.length) + hits.length) % hits.length] : null;
    CSS.highlights.set(name, new Highlight(...hits.filter((h) => h !== now)));
    CSS.highlights.set(`${name}-now`, new Highlight(...(now ? [now] : [])));
    if (!now) return;
    const [r, v] = [now.getBoundingClientRect(), scroller.getBoundingClientRect()];
    if (r.top < v.top || r.bottom > v.bottom) scroller.scrollTop += (r.top - v.top - (v.height - r.height) / 2) / zoom;
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="host" class:dark bind:this={host} style:--zoom={zoom} style:--computer-fail="url({fail})" style:--dialog-question="url({question})" data-takes-focus {oncontextmenu}></div>

<style>
  .host { position: absolute; inset: 0; --view: #fff; --picked: rgb(0 0 0 / 12%); --found: rgb(0 0 0 / 12%); }
  .host.dark { --view: #1e1e1e; --picked: rgb(255 255 255 / 12%); --found: rgb(255 255 255 / 12%); }
</style>
