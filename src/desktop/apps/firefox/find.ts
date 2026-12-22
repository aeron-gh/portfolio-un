// Find in Page: the search itself (toolkit Finder.sys.mjs, nsFind.cpp)
export type Query = { text: string; caps: boolean; marks: boolean; words: boolean; all: boolean; step: -1 | 0 | 1 };
/** total is -1 for more than 1000 (accessibility.typeaheadfind.matchesCountLimit). */
export type Found = { total: number; current: number; wrapped: boolean };
/** find: a search. close: the match becomes the selection. selected: the text selected now. scroll: in pages or lines. */
export type Ask = { find: Query } | { close: true } | { selected: true } | { scroll: number; pages: boolean };

/** Runs inside the page it searches, also as text sent into a frame, so it uses nothing from outside itself. */
export function finder(win: Window & typeof globalThis, own?: HTMLElement) {
  const doc = win.document;
  const root = own ?? doc.body;
  const paints = win.CSS.highlights;
  if (!paints.has('fx-now')) { // two windows can search the same document
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync('::highlight(fx-all){background:#ef0fff;color:#fff}::highlight(fx-now){background:#38d878;color:#fff}');
    doc.adoptedStyleSheets.push(sheet);
    paints.set('fx-now', new win.Highlight()).set('fx-all', new win.Highlight());
  }
  const now = paints.get('fx-now')!;
  const all = paints.get('fx-all')!;
  now.priority = 1;
  let marked: Range[] = [];
  let current: Range | null = null;

  function matches(q: Query): Range[] {
    const fold = (c: string) => {
      const plain = q.marks ? c : c.normalize('NFD').replace(/\p{M}/gu, '');
      return q.caps ? plain : plain.toLowerCase();
    };
    let text = '';
    const from: [Text, number][] = []; // where each letter of text comes from
    let block: Element | null = null;
    const walk = doc.createTreeWalker(root, win.NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode() as Text | null); ) {
      const el = node.parentElement!;
      if (el.closest('script, style, noscript') || !el.checkVisibility({ visibilityProperty: true })) continue;
      let b = el;
      while (b !== root && win.getComputedStyle(b).display.startsWith('inline')) b = b.parentElement!;
      if (b !== block) {
        text += '\n'; // a match never runs from one block into the next
        from.push([node, 0]);
        block = b;
      }
      for (let i = 0; i < node.data.length; i++) {
        const space = /\s/.test(node.data[i]);
        if (space && /\s$/.test(text)) continue; // spaces in a row show as one
        for (const c of space ? ' ' : fold(node.data[i]).split('')) {
          text += c;
          from.push([node, i]);
        }
      }
    }
    const needle = q.text.split('').map(fold).join('').replace(/\s+/g, ' ');
    const letter = /[\p{L}\p{N}_]/u;
    const found: Range[] = [];
    if (!needle) return found;
    for (let i = text.indexOf(needle); i >= 0 && found.length <= 1000; i = text.indexOf(needle, i + needle.length)) {
      const end = i + needle.length;
      if (q.words && (letter.test(text[i - 1] ?? '') || letter.test(text[end] ?? ''))) continue;
      const range = doc.createRange();
      range.setStart(...from[i]);
      range.setEnd(from[end - 1][0], from[end - 1][1] + 1);
      found.push(range);
    }
    return found;
  }

  const selection = (): Range | null => {
    const s = win.getSelection();
    return s?.rangeCount && root.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0) : null;
  };
  function mark(ranges: Range[], one: Range | null): void {
    for (const r of marked) all.delete(r);
    if (current) now.delete(current);
    for (const r of ranges) all.add(r);
    if (one) now.add(one);
    marked = ranges;
    current = one;
  }

  function find(q: Query): Found {
    const found = matches(q);
    const origin = current ?? selection();
    const side = (r: Range) => r.compareBoundaryPoints(win.Range.START_TO_START, origin!);
    // Typing looks from the match shown now, or from the top of what is on the screen.
    let i = !origin ? found.findIndex((r) => r.getBoundingClientRect().bottom > 0)
      : q.step < 0 ? found.findLastIndex((r) => side(r) < 0)
      : found.findIndex((r) => (q.step ? side(r) > 0 : side(r) >= 0));
    const wrapped = i < 0 && found.length > 0;
    if (wrapped) i = q.step < 0 ? found.length - 1 : 0;
    mark(q.all ? found : [], found[i] ?? null);
    if (current) {
      const r = current.getBoundingClientRect();
      const view = own ? own.getBoundingClientRect() : { top: 0, bottom: win.innerHeight };
      if (r.top < view.top || r.bottom > view.bottom) current.startContainer.parentElement!.scrollIntoView({ block: 'center' });
    }
    return { total: found.length > 1000 ? -1 : found.length, current: i + 1, wrapped };
  }

  return (ask: Ask): Found | string | null => {
    if ('find' in ask) return find(ask.find);
    if ('selected' in ask) return selection()?.toString() ?? '';
    if ('scroll' in ask) {
      const box = own ? own.firstElementChild! : doc.scrollingElement!;
      box.scrollBy({ top: ask.scroll * (ask.pages ? box.clientHeight * 0.9 : 48) });
      return null;
    }
    const last = current;
    mark([], null);
    if (last) {
      win.getSelection()!.removeAllRanges();
      win.getSelection()!.addRange(last);
    }
    return null;
  };
}

/** Asks the page a tab shows. null: a page of another site, which nothing here may read. */
export function asker(page: HTMLElement): (ask: Ask) => Promise<Found | string | null> {
  let doc: Document | undefined;
  let here: ReturnType<typeof finder>;
  return async (ask) => {
    const frame = page.querySelector('iframe');
    const seen = frame ? frame.contentDocument : document;
    if (seen) {
      if (doc !== seen) here = frame ? finder(frame.contentWindow as Window & typeof globalThis) : finder(window, page);
      doc = seen;
      return here(ask);
    }
    if (!frame!.srcdoc) return null;
    const { port1, port2 } = new MessageChannel();
    const answer = new Promise<Found | string | null>((resolve) => {
      port1.onmessage = (e) => resolve(e.data);
      setTimeout(resolve, 1000, null); // a broken file may have lost its listener
    });
    frame!.contentWindow!.postMessage(`(self.fxFind??=(${finder})(self))(${JSON.stringify(ask)})`, '*', [port2]);
    return answer;
  };
}
