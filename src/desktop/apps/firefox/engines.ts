// What the address bar's first button offers (SearchModeSwitcher.mjs, UrlbarShared.LOCAL_SEARCH_MODES)
import muted from './icons/audio-muted.svg?url';
import tabBadge from './icons/badge-tab.svg?url';
import tabCut from './icons/badge-tab-mask.svg?url';
import bookmark from './icons/bookmark.svg?url';
import bookmarkBadge from './icons/badge-bookmark.svg?url';
import bookmarkCut from './icons/badge-bookmark-mask.svg?url';
import bing from './icons/engine-bing.png?url';
import ddg from './icons/engine-ddg.svg?url';
import ebay from './icons/engine-ebay.png?url';
import perplexity from './icons/engine-perplexity.svg?url';
import wikipedia from './icons/engine-wikipedia.png?url';
import addons from './icons/addons.svg?url';
import downloads from './icons/downloads.svg?url';
import experiments from './icons/experiments.svg?url';
import eyedropper from './icons/eyedropper.svg?url';
import view from './icons/firefox-view.svg?url';
import forget from './icons/forget.svg?url';
import help from './icons/help.svg?url';
import highlights from './icons/highlights.svg?url';
import library from './icons/library.svg?url';
import login from './icons/login.svg?url';
import pdf from './icons/pdf.svg?url';
import print from './icons/print.svg?url';
import privateIcon from './icons/private-browsing.svg?url';
import reader from './icons/reader-mode.svg?url';
import reload from './icons/reload.svg?url';
import screenshot from './icons/screenshot.svg?url';
import settings from './icons/settings.svg?url';
import themes from './icons/themes.svg?url';
import translations from './icons/translations.svg?url';
import glass from './icons/search-glass.svg?url';
import globe from './icons/defaultFavicon.svg?url';
import google from './icons/google-favicon.png?url';
import clock from './icons/history.svg?url';
import historyBadge from './icons/badge-history.svg?url';
import historyCut from './icons/badge-history-mask.svg?url';
import lightning from './icons/lightning-bolt.svg?url';
import openTabs from './icons/open-tabs.svg?url';
import { close, focus } from '../../wm/wm.svelte';
import { addTab, browsers, closeTab, history, marks, type Mark, type Mode, type Result, type Tab, type Visit } from './session.svelte';
import { display, searchUrl } from './url';

// search-config-v2.json, less the partner codes that pay Mozilla
const engine = (name: string, img: string, url: string | ((text: string) => string), web = false): Mode => {
  const to = typeof url === 'string' ? (text: string) => url + encodeURIComponent(text).replace(/%20/g, '+') : url;
  return {
    name, img, to, hint: web ? 'Search the Web' : 'Enter search terms', label: `Search ${web ? 'with ' : ''}${name}`,
    list: (text) => (text ? [{ icon: glass, title: text, action: `Search with ${name}`, to: to(text) }] : []),
  };
};
export const ENGINES: Mode[] = [
  engine('Google', google, searchUrl, true),
  engine('Bing', bing, 'https://www.bing.com/search?form=MOZLBR&q=', true),
  engine('DuckDuckGo', ddg, 'https://duckduckgo.com/?q=', true),
  engine('eBay', ebay, 'https://www.ebay.com/sch/?kw='),
  engine('Perplexity', perplexity, 'https://www.perplexity.ai/search?q='),
  engine('Wikipedia (en)', wikipedia, 'https://en.wikipedia.org/wiki/Special:Search?sourceid=Mozilla-search&search='),
];

/** The pages whose title or address has every word typed, 10 at most (browser.urlbar.maxRichResults). */
export function match(pages: Visit[], text: string): Visit[] {
  const words = text.toLowerCase().split(/\s+/);
  return pages.filter((p) => words.every((w) => `${p.title} ${p.url}`.toLowerCase().includes(w))).slice(0, 10);
}
const local = (name: string, icon: string, list: Mode['list']): Mode => ({
  name, icon, list, hint: 'Enter search terms', label: `Search ${name.toLowerCase()}`,
});
const pages = (from: () => Visit[], badge: string, cut: string) => (text: string): Result[] =>
  match(from(), text).map((p) => ({ icon: globe, img: p.icon, title: p.title || display(p.url), url: display(p.url), to: p.url, badge: [badge, cut], found: true }));

// ponytail: Firefox orders by how often and how lately a page was opened, here only how lately
const seen = (m: Mark) => (history.findIndex((v) => v.url === m.url) + 1 || 1e9) + (m.rank ?? 0);
const ranked = () => [...marks].sort((a, b) => seen(a) - seen(b));

/** The tabs of every window but the one in front, each address once (UrlbarProviderOpenTabs). */
function openTabsLike(text: string, here: Tab): Result[] {
  const all = Object.entries(browsers).flatMap(([id, b]) => b.tabs.map((tab) => ({ ...tab, go: () => switchTo(id, tab.id, here.id) })));
  const once = all.filter((t, i) => t.id !== here.id && !/^about:|^$/.test(t.url) && all.findIndex((o) => o.url === t.url && o.id !== here.id) === i);
  return match(once, text).map((p) => ({ icon: globe, img: p.icon, title: p.title || display(p.url), kind: 'tab', run: (p as (typeof all)[0]).go, badge: [tabBadge, tabCut], found: true }));
}
/** UrlbarInput pickResult: an empty tab closes behind the visitor. */
function switchTo(win: string, id: number, from: number): void {
  browsers[win].active = id;
  focus(win);
  for (const [w, b] of Object.entries(browsers)) {
    const tab = b.tabs.find((t) => t.id === from);
    if (tab?.kind === 'newtab' && !tab.back.length && !tab.forward.length) closeTab(b, tab, () => close(w));
  }
}

// QuickActionsLoaderDefault: the label, the icon, and the words that find it
// ponytail: only Firefox help does something, the rest wait for their windows
const ACTIONS: [string, string, string][] = [
  ['View add-ons', addons, 'extensions,themes,addons,add-ons'],
  ['Manage bookmarks', bookmark, 'bookmarks,manage bookmarks'],
  ['Clear recent history', forget, 'cookies,clear cookies,cache,clear cache,browsing data,clear browsing data,history,clear recent history'],
  ['Manage AI controls', highlights, 'disable ai,off ai,manage ai'],
  ['View downloads', downloads, 'downloads'],
  ['Open PDF editor', pdf, 'pdf'],
  ['Manage extensions', addons, 'extensions,addons,add-ons'],
  ['Firefox help', help, 'help,support'],
  ['Open Firefox View', view, 'open firefox view,firefox view,open view,view'],
  ['Pick a color', eyedropper, 'color picker,eyedropper,pick color'],
  ['Open Library', library, 'library'],
  ['Manage passwords', login, 'logins,passwords'],
  ['Mute tabs playing audio', muted, 'mute,shush,sssssh'],
  ['Print page', print, 'print'],
  ['Open private window', privateIcon, 'private browsing'],
  ['Restart Firefox', reload, 'restart'],
  ['Save page as PDF', pdf, 'pdf,save page'],
  ['Take a screenshot', screenshot, 'screenshot,take a screenshot'],
  ['Manage settings', settings, 'settings,preferences,options,manage'],
  ['Manage themes', themes, 'themes,add-ons,addons'],
  ['Translate', translations, 'translate'],
  ['View page source', reader, 'view source,source,page source'],
  ['Open Firefox Labs', experiments, 'labs,experiment'],
];
const HELP = 'https://support.mozilla.org/products/firefox?as=u&utm_source=inproduct';
const actions = (text: string, here: Tab): Result[] =>
  ACTIONS.filter(([, , words]) => words.split(',').some((w) => w.startsWith(text.toLowerCase()))).map(([title, icon]) => ({
    title, icon, kind: 'action', off: icon === muted, img: icon === privateIcon ? icon : undefined,
    run: () => void (icon === help && addTab(Object.values(browsers).find((b) => b.tabs.some((t) => t.id === here.id))!, HELP)),
  }));
export const LOCAL: Mode[] = [
  local('Bookmarks', bookmark, pages(ranked, bookmarkBadge, bookmarkCut)),
  local('Tabs', openTabs, openTabsLike),
  local('History', clock, pages(() => history, historyBadge, historyCut)),
  local('Actions', lightning, actions),
];
