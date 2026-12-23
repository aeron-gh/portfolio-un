// Firefox 162's right-click menus (main-popupset.inc.xhtml, browser-context.inc.xhtml)
import { close, focus, launch } from '../../wm/wm.svelte';
import back from './icons/back.svg?url';
import briefcase from './icons/briefcase.svg?url';
import cart from './icons/cart.svg?url';
import defaultFavicon from './icons/defaultFavicon.svg?url';
import dollar from './icons/dollar.svg?url';
import fingerprint from './icons/fingerprint.svg?url';
import forward from './icons/forward.svg?url';
import reloadIcon from './icons/reload.svg?url';
import starred from './icons/bookmark.svg?url';
import star from './icons/bookmark-hollow.svg?url';
import tabGroup from './icons/tab-group.svg?url';
import stopIcon from './icons/close.svg?url';
import { tint } from './group-colors';
import type { MenuItem, Row } from './Menu.svelte';
import { addTab, adopt, browsers, clip, closeTab, copy, detach, go, groupsOf, marks, moveTab, newGroup, prefs, reopenTab, step, stop, toEnd, visit, type Browser, type Group, type Tab } from './session.svelte';
import { fixup, isSearch, searchUrl } from './url';

const web = (url: string) => /^https?:/.test(url);
const reload = (t: Tab) => void go(t, t.url);

// CONTAINER_COLORS in Nova: light-dark(50, 40) for blue and green
export const containers: (Row | 'sep')[] = [
  { label: 'Personal', icon: fingerprint, color: 'light-dark(#455fe7, #5a87fd)' },
  { label: 'Work', icon: briefcase, color: '#f4682c' },
  { label: 'Banking', icon: dollar, color: 'light-dark(#008865, #11ae84)' },
  { label: 'Shopping', icon: cart, color: '#db54bf' },
  'sep',
  { label: 'Add new container' },
  { label: 'Manage containers' },
];
const chatbot: Row = {
  label: 'Ask an AI Chatbot', key: 'z', sub: [{ label: 'Summarize Page' }, { label: 'Choose an AI Chatbot' }, 'sep', { label: 'Remove AI Chatbot' }],
};
/** .sync-ui-item, on web pages only. */
const mobile = (label: string, signIn: string): MenuItem[] => ['sep', { label, key: 'n', sub: [{ label: signIn }] }];

/** Add Tab to New Group, or with other groups to choose from a list of them, in every window. */
function groupMenu(winId: string, b: Browser, t: Tab, ask: (g: Group) => void): MenuItem[] {
  const groups = Object.entries(browsers).flatMap(([id, to]) => groupsOf(to).filter((g) => g !== t.group).map((g): Row => ({
    label: g.name || 'Unnamed group', icon: tabGroup, color: tint(g.color).slice(5).split(';')[0],
    run: () => {
      if (to !== b) adopt(b, t, to, to.tabs.length, () => close(winId));
      toEnd(to, t, g);
      focus(id);
    },
  })));
  const fresh = () => ask(newGroup(b, t));
  return [
    groups.length ? { label: 'Add Tab to Group', key: 'G', sub: [{ label: 'New Group', key: 'G', run: fresh }, 'sep', ...groups] } : { label: 'Add Tab to New Group', key: 'G', run: fresh },
    ...(t.group ? [{ label: 'Remove from Group', key: 'R', run: () => toEnd(b, t, t.group!, true) }] : []),
  ];
}

/** #tabContextMenu. ask: opens the panel that names a new group. */
export function tabMenu(winId: string, b: Browser, t: Tab, ask: (g: Group) => void): MenuItem[] {
  const i = b.tabs.indexOf(t);
  const last = b.tabs.length - 1;
  const only = last === 0;
  const dupes = b.tabs.filter((o) => o !== t && o.url === t.url);
  const shut = (tabs: Tab[]) => tabs.forEach((o) => closeTab(b, o, () => close(winId)));
  return [
    { label: 'New Tab to Right', key: 'w', run: () => addTab(b, 'about:newtab', i + 1, true, t.group) },
    ...groupMenu(winId, b, t, ask),
    { label: 'Add Split View', key: 't' },
    'sep',
    { label: 'Reload Tab', key: 'R', run: () => reload(t) },
    { label: 'Mute Tab', key: 'M' },
    { label: 'Pin Tab', key: 'P' },
    { label: 'Unload Tab', key: 'U' },
    { label: 'Duplicate Tab', key: 'D', run: () => addTab(b, t.url, i + 1, true, t.group) },
    'sep',
    chatbot,
    'sep',
    { label: 'Bookmark Tab…', key: 'B' },
    {
      label: 'Move Tab', key: 'v', sub: [
        { label: 'Move to New Window', key: 'W', disabled: only, run: () => detach(b, t) },
        { label: 'Move to Mini Window', key: 'M', badge: 'Beta' },
        { label: 'Move to Start', key: 'S', disabled: i === 0, run: () => moveTab(b, t, 0) },
        { label: 'Move to End', key: 'E', disabled: i === last, run: () => moveTab(b, t, last) },
      ],
    },
    ...(web(t.url) ? [{ label: 'Share', key: 'h', sub: [{ label: 'Copy Link', key: 'L', run: () => copy(t.url) }, { label: 'Create QR Code', key: 'Q' }] }] : []),
    { label: 'Open in New Container Tab', key: 'e', sub: containers },
    { label: 'Select All Tabs', key: 'S', disabled: only },
    ...(web(t.url) ? mobile('Send to Mobile', 'Sign in to Send Tabs') : []),
    'sep',
    { label: 'Close Tab', key: 'C', run: () => shut([t]) },
    { label: 'Close Duplicate Tabs', key: 'x', disabled: !dupes.length, run: () => shut(dupes) },
    {
      label: 'Close Multiple Tabs', key: 'M', disabled: only, sub: [
        { label: 'Close Tabs to Left', key: 'l', disabled: i === 0, run: () => shut(b.tabs.slice(0, i)) },
        { label: 'Close Tabs to Right', key: 'i', disabled: i === last, run: () => shut(b.tabs.slice(i + 1)) },
        { label: 'Close Other Tabs', key: 'o', disabled: only, run: () => shut(b.tabs.filter((o) => o !== t)) },
      ],
    },
    { label: 'Reopen Closed Tab', key: 'o', disabled: !b.closed.length, run: () => reopenTab(b) },
  ];
}

/** #new-tab-button-popup */
export const newTabMenu = (b: Browser): MenuItem[] => [{ label: 'New Tab', run: () => addTab(b) }, 'sep', ...containers];

/** browser-places.js buildBookmarksToolbarSubmenu: Ctrl+Shift+B stands at what it would do next. */
export function bookmarksToolbar(): Row {
  const row = (label: string, key: string, mode: typeof prefs.bookmarks, next: boolean): Row =>
    ({ label, key, radio: prefs.bookmarks === mode, keys: next ? 'Ctrl+Shift+B' : undefined, run: () => (prefs.bookmarks = mode) });
  const never = prefs.bookmarks === 'never';
  return {
    label: 'Bookmarks Toolbar', key: 'B',
    sub: [row('Always Show', 'A', 'always', never), row('Only Show on New Tab', 'O', 'newtab', false), row('Never Show', 'N', 'never', !never)],
  };
}

/** #toolbar-context-menu. button: it can be taken off the toolbar. fixed: it cannot. */
export function toolbarMenu(b: Browser, on: 'strip' | 'empty' | 'sidebar' | 'button' | 'extensions' | 'fixed'): MenuItem[] {
  const tab = b.tabs.find((t) => t.id === b.active)!;
  const vertical: MenuItem = { label: 'Turn on Vertical Tabs' };
  const top: MenuItem[] =
    on === 'strip' ? [
      { label: 'New Tab', key: 'w', run: () => addTab(b) },
      'sep',
      { label: 'Reload Selected Tab', key: 'R', run: () => reload(tab) },
      { label: 'Bookmark Selected Tab…', key: 'T' },
      { label: 'Select All Tabs', key: 'S', disabled: b.tabs.length === 1 },
      { label: 'Reopen Closed Tab', key: 'o', disabled: !b.closed.length, run: () => reopenTab(b) },
      'sep', vertical, 'sep',
    ]
    : on === 'empty' ? [vertical, 'sep']
    : on === 'fixed' ? []
    : [
      ...(on === 'sidebar' ? [{ label: 'Customize Sidebar' }, vertical, 'sep' as const] : []),
      { label: 'Pin to Overflow Menu', key: 'P', disabled: on === 'extensions' },
      { label: 'Remove from Toolbar', key: 'R' },
      'sep',
    ];
  return [...top, { label: 'Menu Bar', key: 'M', check: false }, bookmarksToolbar(), 'sep', { label: 'Customize Toolbar…', key: 'C' }];
}

/** #backForwardMenu: up to 15 pages around this one, newest first. Nothing for a tab with one page. */
export function historyMenu(t: Tab): MenuItem[] {
  const pages = [...t.back, visit(t), ...t.forward.toReversed()];
  if (pages.length < 2) return [];
  const here = t.back.length;
  let start = Math.max(here - 7, 0);
  const end = Math.min(start === 0 ? 15 : here + 8, pages.length);
  if (end === pages.length) start = Math.max(end - 15, 0);
  return pages.slice(start, end).map((p, k): MenuItem => {
    const by = start + k - here;
    const label = p.title || p.url;
    if (!by) return { label, radio: true, bold: true, run: () => reload(t) };
    return { label, ...(p.icon ? { img: p.icon } : { icon: defaultFavicon }), run: () => step(t, by) };
  }).reverse();
}

/** #contentAreaContextMenu on Firefox's own pages. A framed site shows the visitor's browser's menu. */
export const pageMenu = (t: Tab, mark: () => void): MenuItem[] => [
  [
    { label: 'Back', icon: back, disabled: !t.back.length, run: () => step(t, -1) },
    { label: 'Forward', icon: forward, disabled: !t.forward.length, run: () => step(t, 1) },
    t.loading ? { label: 'Stop', icon: stopIcon, run: () => stop(t) } : { label: 'Reload', icon: reloadIcon, run: () => reload(t) },
    marks.some((m) => m.url === t.url) ? { label: 'Edit Bookmark…', icon: starred, run: mark } : { label: 'Bookmark Page…', icon: star, run: mark },
  ],
  'sep',
  { label: 'Save Page As…', key: 'P' },
  { label: 'Select All', key: 'A' },
  'sep',
  { label: 'Take Screenshot', key: 'T' },
  { label: 'Move Section to Mini Window', key: 'w', badge: 'Beta' },
  'sep',
  chatbot,
  'sep',
  { label: 'View Page Source', key: 'V' },
  { label: 'Inspect', key: 'Q' },
  ...(web(t.url) ? mobile('Send to Mobile', 'Sign in to Send a Page') : []),
];

/** The same menu on a link. A new tab opens behind this one (browser.tabs.loadInBackground). */
export const linkMenu = (b: Browser, url: string, text: string): MenuItem[] => {
  const next = b.tabs.findIndex((t) => t.id === b.active) + 1;
  const { group } = b.tabs[next - 1]; // a link stays in the group of its page
  return [
    { label: 'Open Link in New Tab', key: 'T', run: () => addTab(b, url, next, false, group) },
    { label: 'Open Link in Split View', key: 'M' },
    { label: 'Open Link in New Container Tab', key: 'w', sub: containers },
    { label: 'Open Link in New Window', key: 'd', run: () => void launch('firefox', { url }) },
    { label: 'Open Link in New Private Window', key: 'P' },
    { label: 'Preview Link', key: 'J' },
    'sep',
    { label: 'Bookmark Link…', key: 'B' },
    { label: 'Save Link As…', key: 'k' },
    { label: 'Copy Link', key: 'L', run: () => copy(url) },
    { label: 'Copy Clean Link', key: 'u', disabled: true },
    ...mobile('Send Link to Mobile', 'Sign in to Send a Link'),
    'sep',
    { label: `Search Google for “${text}”`, key: 'S', run: () => addTab(b, searchUrl(text), next, true, group) },
    { label: 'Translate Link Text to English', key: 'n' },
    chatbot,
    'sep',
    { label: 'Inspect', key: 'Q' },
  ];
};

/** .textbox-contextmenu. A page cannot read the clipboard, so Paste waits for a copy made in here. */
export function fieldMenu(field: HTMLInputElement, isPage: boolean, picked: string, pasteAndGo: (text: string) => void): MenuItem[] {
  const text = clip.text;
  const edit = (command: string, value?: string) => () => document.execCommand(command, false, value); // keeps the browser's own undo
  const search = isSearch(fixup(text) ?? '');
  return [
    { label: 'Undo', key: 'U', run: edit('undo') },
    { label: 'Redo', key: 'R', disabled: !document.queryCommandEnabled('redo'), run: edit('redo') },
    'sep',
    { label: 'Cut', key: 't', disabled: !picked, run: () => (copy(picked), edit('delete')()) },
    { label: 'Copy', key: 'C', disabled: !picked, run: () => copy(picked) },
    ...(isPage ? [{ label: 'Copy Clean Link', key: 'n', disabled: true }] : []),
    { label: 'Paste', key: 'P', disabled: !text, run: edit('insertText', text) },
    // Firefox names this row only once there is something to paste (UrlbarInputBase #initPasteAndGo)
    { label: text ? (search ? 'Paste and Search' : 'Paste and Go') : '', key: text ? (search ? 'S' : 'G') : '', disabled: !text, run: () => pasteAndGo(text) },
    { label: 'Delete', key: 'D', disabled: !picked, run: edit('delete') },
    { label: 'Select All', key: 'A', disabled: !field.value, run: () => field.select() },
  ];
}
