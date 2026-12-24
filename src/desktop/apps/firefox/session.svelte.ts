// The open Firefox windows and their tabs, shared so any app can open a link in them
import type { NetError, Page } from '../../../../worker/page';
import { fs } from '../../fs/fs.svelte';
import { focus, launch, wm } from '../../wm/wm.svelte';
import type { Item } from './folders.svelte';
import { COLORS, type Color } from './group-colors';
import newTabIcon from './icons/icon32.png?url';
import infoIcon from './icons/info.svg?url';
import { imagePage } from './image-page';
import { LINKS, type Link } from './links';

/** What a tab shows: one of Firefox's own pages, a site in a frame, a local file, or an error page.
 *  title is the page's own <title>, empty for none: the tab is then named by its address (labelFor). */
export type Kind = 'newtab' | 'blank' | 'site' | 'file' | 'blocked' | NetError;
/** A tab group (tabgroup.mjs). It lives as long as a tab points to it, and its tabs stand side by side. */
export type Group = { id: number; name: string; color: Color; folded: boolean; seen?: number };
/** A page a tab has shown. forward's last one is the next page. */
export type Visit = { url: string; title: string; icon: string };
export type Tab = Visit & {
  id: number; kind: Kind; src: string; loading: boolean; back: Visit[]; forward: Visit[]; zoom: number; nav: number; shown: number;
  bar?: boolean; // the address bar had the keyboard when this tab was left
  mode?: Mode; // the address bar searches with this until a page loads
  group?: Group;
  pinned?: boolean; // the pinned tabs are the first ones of a window, and in no group
};
/** A row under the address bar. */
export type Result = {
  icon: string;
  img?: string; // a site's own icon
  title: string;
  action?: string;
  url?: string;
  to?: string;
  run?: () => void;
  badge?: [string, string]; // a mark in the icon's corner, and the hole it sits in
  kind?: 'tab' | 'action'; // an open tab, or an action drawn as a button
  off?: boolean;
  found?: boolean; // the typed words in it are bold
};
/** A search mode: an engine, or with no `to` a list of Firefox's own. hint and label: the empty field's text and its name. */
export type Mode = {
  name: string; img?: string; icon?: string; hint: string; label: string; to?: (text: string) => string; list: (text: string, tab: Tab) => Result[];
};
/** New Tab's search box hands its keys to the address bar: 'caret' until something is typed. */
export type Handoff = '' | 'caret' | 'typing';
export type Browser = { tabs: Tab[]; active: number; closed: Closed[] };
/** shut: it was a whole group, not a tab. */
export type Closed = Visit & { at: number; group?: Group; pinned?: boolean; shut?: Shelved };

export const browsers: Record<string, Browser> = $state({});
/** Settings every window shares. bookmarks: browser.toolbars.bookmarks.visibility. other: Show Other Bookmarks */
export const prefs: { bookmarks: 'always' | 'newtab' | 'never'; other: boolean } = $state({ bookmarks: 'newtab', other: true });
/** Where a bookmark is: 'toolbar', 'menu', 'other' or a folder's id, and its place there, the lowest first. */
export type Spot = { folder: string; at: number };
/** rank: where one of Firefox's own four goes in the Bookmarks search, after the visitor's. */
export type Mark = Visit & Spot & { rank?: number };
/** The bookmarks, newest first. places.ts puts Firefox's own four in. */
export const marks: Mark[] = $state([]);
/** New Tab's shortcuts, all pinned. on: they show, in this many rows of 8. */
export const top: { links: Link[]; rows: number; on: boolean } = $state({ links: [...LINKS], rows: 1, on: true });
/** What is open over New Tab. */
export type Open = {
  what: 'menu' | 'form' | 'delete' | 'customize';
  at: number; // the shortcut's place, or for a new one -1 (the front) or the list's length (the end)
  anchor?: HTMLElement;
};
/** Pages visited since the desktop started, newest first, each once, no error pages. */
export const history: Visit[] = $state([]);
function remember(tab: Tab): void {
  const at = history.findIndex((v) => v.url === tab.url);
  if (at >= 0) history.splice(at, 1);
  history.unshift(visit(tab));
}
/** A page's icon is known once it has been visited. */
export const iconOf = (url: string) => history.find((v) => v.url === url)?.icon ?? '';
/** Sites with Enhanced Tracking Protection turned off, by host. */
export const unprotected: Record<string, boolean> = $state({});
/** The last text copied in Firefox, and the bookmark, folder or separator it came from. */
export const clip: { text: string; item?: Item; cut?: boolean } = $state({ text: '' });
export function copy(text: string, item?: Item, cut = false): void {
  Object.assign(clip, { text, item, cut });
  void navigator.clipboard?.writeText(text).catch(() => {});
}
let seq = 0;

/** tabs: from another window, with their history. active: the one to show. */
export function attach(winId: string, url?: string, tabs: Tab[] = [], active = tabs[0]?.id ?? 0): Browser {
  if (!browsers[winId]) {
    browsers[winId] = { tabs, active, closed: [] };
    if (!tabs.length) addTab(browsers[winId], url);
  }
  return browsers[winId];
}

/** How many tabs are pinned. */
export const pins = (b: Browser) => b.tabs.filter((t) => t.pinned).length;

/** group: the one it joins. A place between two tabs of a group is in it too. */
export function addTab(b: Browser, url = 'about:newtab', at = b.tabs.length, select = true, group = between(b, at), pinned = false): Tab {
  at = pinned ? Math.min(at, pins(b)) : Math.max(at, pins(b));
  b.tabs.splice(at, 0, { id: ++seq, url: '', title: '', icon: '', kind: 'blank', src: '', loading: false, back: [], forward: [], zoom: 1, nav: 0, shown: 0, group, pinned });
  const tab = b.tabs[at];
  if (group) group.folded = false;
  if (select) b.active = tab.id;
  void go(tab, url);
  return tab;
}

// SessionStore #shouldSaveTabState: a tab whose only page was New Tab or a blank page is not kept
export const blank = (t: Tab) => (t.kind === 'newtab' || t.url === 'about:blank') && !t.back.length && !t.forward.length;

/** removeTab: the next one is to its right or else to its left, first of those in sight. keep: it can be reopened. */
export function closeTab(b: Browser, tab: Tab, closeWindow: () => void, keep = true): void {
  const at = b.tabs.indexOf(tab);
  if (keep && !blank(tab)) b.closed.push({ ...visit(tab), at, group: tab.group, pinned: tab.pinned });
  if (b.tabs.length === 1) return closeWindow(); // the last tab takes its window with it
  b.tabs.splice(at, 1);
  const near = [...b.tabs.slice(at), ...b.tabs.slice(0, at).reverse()];
  if (b.active === tab.id) b.active = (near.find((t) => !t.group?.folded) ?? near[0]).id;
}

/** pinTab, unpinTab: it goes between the pinned tabs and the others. */
export function pin(b: Browser, tab: Tab, on = !tab.pinned): void {
  b.tabs.splice(b.tabs.indexOf(tab), 1);
  b.tabs.splice(pins(b), 0, tab);
  Object.assign(tab, { pinned: on, group: undefined });
}

/** Move to Start and Move to End take a tab out of its group. */
export function moveTab(b: Browser, tab: Tab, to: number, group?: Group): void {
  b.tabs.splice(b.tabs.indexOf(tab), 1);
  b.tabs.splice(to, 0, tab);
  tab.group = group;
}

/** The tabs to be seen in the strip. */
export const inSight = (b: Browser) => b.tabs.filter((t) => !t.group?.folded || t.id === b.active);
export const groupsOf = (b: Browser) => [...new Set(b.tabs.flatMap((t) => t.group ?? []))];
export const tabsOf = (b: Browser, group: Group) => b.tabs.filter((t) => t.group === group);
function between(b: Browser, at: number): Group | undefined {
  const { group } = b.tabs[at - 1] ?? {};
  return group === b.tabs[at]?.group ? group : undefined;
}

/** The first colour no group has (nextUnusedColor). */
export function nextColor(): Color {
  const used = Object.values(browsers).flatMap(groupsOf).map((g) => g.color);
  return COLORS.find((c) => !used.includes(c)) ?? COLORS[Math.floor(Math.random() * COLORS.length)];
}

/** addTabGroup, in the place of the tab, or before the group it leaves. */
export function newGroup(b: Browser, tab: Tab, select = true): Group {
  if (tab.pinned) pin(b, tab);
  const group: Group = $state({ id: ++seq, name: '', color: nextColor(), folded: false });
  moveTab(b, tab, tab.group ? b.tabs.findIndex((t) => t.group === tab.group) : b.tabs.indexOf(tab), group);
  if (select) b.active = tab.id;
  return group;
}

/** Puts a tab behind the last one of a group: in it, or just out of it. */
export function toEnd(b: Browser, tab: Tab, group: Group, out = false): void {
  if (tab.pinned) return; // moveTabToExistingGroup
  const at = b.tabs.indexOf(tab);
  b.tabs.splice(at, 1);
  const last = b.tabs.findLastIndex((t) => t.group === group);
  b.tabs.splice(last < 0 ? at : last + 1, 0, tab);
  tab.group = out ? undefined : group;
}

/** A closed group: its name, colour and pages (SessionStore savedGroups). */
export type Shelved = Pick<Group, 'id' | 'name' | 'color'> & { pages: Visit[] };
/** The saved groups of every window, the newest first. */
export const shelf: Shelved[] = $state([]);

/** removeTabGroup, or saveAndClose. A window that loses all its tabs gets a new one. */
export function closeGroup(b: Browser, group: Group, save = false): void {
  const { id, name, color } = group;
  const tabs = tabsOf(b, group);
  const shut: Shelved = $state({ id, name, color, pages: tabs.filter((t) => !blank(t)).map(visit) });
  if (tabs.length === b.tabs.length) addTab(b);
  tabs.forEach((t) => closeTab(b, t, () => {}, false));
  if (save) shelf.unshift(shut);
  if (shut.pages.length) b.closed.push({ url: '', title: '', icon: '', at: 0, shut });
}

/** openSavedTabGroup, undoCloseTabGroup: at the end of the strip, with its first tab in front. */
export function openGroup(b: Browser, shut: Shelved): Group {
  for (const list of [shelf, ...Object.values(browsers).map((o) => o.closed)]) {
    const i = list.findIndex((o) => o === shut || ('shut' in o && o.shut === shut));
    if (i >= 0) list.splice(i, 1);
  }
  const group: Group = $state({ id: shut.id, name: shut.name, color: shut.color, folded: false });
  shut.pages.forEach((p, i) => addTab(b, p.url, b.tabs.length, !i, group));
  return group;
}

/** replaceTabsWithWindow. A single tab leaves its group, and a whole group goes along. */
export function detach(b: Browser, tab: Tab, group?: Group): void {
  const tabs = group ? tabsOf(b, group) : [tab];
  void launch('firefox', { tabs, active: tabs.find((t) => t.id === b.active)?.id });
  tabs.forEach((t) => closeTab(b, t, () => {}, false));
  Object.assign(tab, { group, pinned: false });
}

/** moveTabsBefore, moveTabsAfter: next to a tab, in its group, or next to a whole group. */
export function place(b: Browser, what: Tab | Group, by: Tab | Group, before: boolean): void {
  const mine = 'folded' in what ? tabsOf(b, what) : [what];
  const rest = b.tabs.filter((t) => !mine.includes(t));
  const near = (t: Tab) => t === by || t.group === by;
  rest.splice(before ? rest.findIndex(near) : rest.findLastIndex(near) + 1, 0, ...mine);
  if (!('folded' in what)) what.group = 'folded' in by ? undefined : by.group;
  b.tabs.splice(0, rest.length, ...rest);
}

/** adoptTabGroup: the whole group goes to another window. */
export function adoptGroup(b: Browser, group: Group, to: Browser, at: number, closeWindow: () => void): void {
  at = Math.max(at, pins(to));
  while (at > 0 && to.tabs[at]?.group && to.tabs[at].group === to.tabs[at - 1].group) at--; // never inside another group
  tabsOf(b, group).forEach((t, i) => {
    adopt(b, t, to, at + i, closeWindow);
    t.group = group;
  });
}

/** adoptTab: a tab goes to another window, which stays where it is in the stack. */
export function adopt(b: Browser, tab: Tab, to: Browser, at: number, closeWindow: () => void): void {
  closeTab(b, tab, closeWindow, false);
  tab.pinned = at < pins(to) || (tab.pinned && at === pins(to));
  tab.group = between(to, at);
  to.tabs.splice(at, 0, tab);
  to.active = tab.id;
}

/** Ctrl+Shift+T: the last closed tab, or the one picked, back where it was. */
export function reopenTab(b: Browser, i = b.closed.length - 1, room = true): void {
  const [last] = b.closed.splice(i, 1);
  if (!last) return;
  const [lone] = b.tabs;
  const spare = room && b.tabs.length === 1 && blank(lone); // a lone empty tab makes room (SessionWindowUI undoCloseTab)
  const mates = b.tabs.flatMap((t, i) => (last.group && t.group === last.group ? i : []));
  if (last.shut) openGroup(b, last.shut);
  else if (mates.length) addTab(b, last.url, Math.min(Math.max(last.at, mates[0]), mates.at(-1)! + 1), true, last.group);
  else addTab(b, last.url, Math.min(last.at, b.tabs.length), true, undefined, last.pinned);
  if (spare) closeTab(b, lone, () => {}, false);
}

/** The page a tab shows, as its history lists it: an error page has no title there. */
export const visit = (t: Tab): Visit => ({
  url: t.url, title: t.kind === 'newtab' ? 'New Tab' : t.kind === 'site' || t.kind === 'file' || t.kind === 'blocked' ? t.title : '', icon: t.kind === 'site' ? t.icon : '',
});

const set = (tab: Tab, kind: Kind, title: string, icon = '', src = '') =>
  Object.assign(tab, { kind, title, icon, src, loading: false, shown: tab.nav });

/** Loads an address in a tab. fresh: a new visit, not a step back or forward. */
export async function go(tab: Tab, url: string, push = false, fresh = true): Promise<void> {
  if (push && tab.url) {
    tab.back.push(visit(tab));
    tab.forward = [];
  }
  const nav = ++tab.nav;
  tab.url = url;
  tab.mode = undefined;
  if (url === 'about:newtab' || url === 'about:home') return void set(tab, 'newtab', '', newTabIcon); // the window reads just "Mozilla Firefox" here
  if (url.startsWith('about:')) return void set(tab, 'blank', ''); // ponytail: about:blank only, other about: pages show it too
  if (url.startsWith('file://')) return void openFile(tab, url, fresh);
  tab.loading = true;
  if (tab.kind === 'newtab' || tab.kind === 'blank') tab.title = '';
  let page: Page;
  try {
    const res = await fetch(`/api/page?url=${encodeURIComponent(url)}`); // the Worker checks if a frame may show it
    page = res.ok ? await res.json() : { url, error: 'connectionFailure' };
  } catch {
    page = { url, error: 'connectionFailure' }; // the visitor is offline
  }
  if (nav !== tab.nav) return; // the tab went somewhere else meanwhile
  tab.url = page.url;
  if ('error' in page) return void set(tab, page.error, 'Problem loading page', infoIcon);
  if (page.icon) for (const m of marks) if (m.url === page.url) m.icon = page.icon;
  if (!page.frame) {
    if (fresh) window.open(page.url, '_blank', 'noopener'); // the real site in the visitor's own browser, on a new visit only
    return void set(tab, 'blocked', page.title, page.icon); // Firefox's error for a site that refuses frames
  }
  Object.assign(tab, { kind: 'site', title: page.title, icon: page.icon, src: page.url, shown: nav });
  if (fresh) remember(tab);
  // loading ends with the frame's load event
}

/** Added to a local file's page: its frame is closed to us, so Find in Page sends it code to run. */
const LISTENER = '<script>addEventListener("message",e=>{e.source==parent&&e.ports[0]?.postMessage((0,eval)(e.data))})</script>';

async function openFile(tab: Tab, url: string, fresh: boolean): Promise<void> {
  const nav = tab.nav;
  const path = decodeURIComponent(new URL(url).pathname);
  const node = fs().stat(path);
  let page: { title: string; html: string };
  if (node?.url && node.mime?.startsWith('image/')) {
    page = await imagePage(node.name, node.mime, node.url);
    if (nav !== tab.nav) return; // the tab went somewhere else meanwhile
  } else {
    let html: string;
    try {
      html = fs().read(path);
    } catch {
      return void set(tab, 'blank', ''); // ponytail: Firefox's "File not found" page, when files can vanish
    }
    page = { title: /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1].trim() ?? '', html };
  }
  set(tab, 'file', page.title, '', page.html + LISTENER);
  if (fresh) remember(tab);
}

export function stop(tab: Tab): void {
  tab.nav++; // a check still on its way is dropped
  tab.loading = false;
}

/** Back (negative) or forward through a tab's history, by any number of pages. */
export function step(tab: Tab, by: number): void {
  const [from, to] = by < 0 ? [tab.back, tab.forward] : [tab.forward, tab.back];
  const n = Math.abs(by);
  if (!n || from.length < n) return;
  to.push(visit(tab));
  for (let i = 1; i < n; i++) to.push(from.pop()!);
  void go(tab, from.pop()!.url, false, false);
}

/** The Firefox window used last. not: a new one, which asks for the one before it. */
export const lastUsed = (not?: string) => wm.wins.filter((w) => browsers[w.id] && w.id !== not).sort((a, b) => b.z - a.z)[0];

/** `firefox <url>` (and `firefox <file>`): a new tab in the last Firefox window used, or a first window. */
export async function open(target: string): Promise<void> {
  const url = target.startsWith('/') ? `file://${encodeURI(target)}` : target;
  const win = lastUsed();
  if (!win) {
    await launch('firefox', { url });
    return;
  }
  addTab(browsers[win.id], url);
  focus(win.id);
}
