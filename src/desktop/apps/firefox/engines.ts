// What the address bar's first button offers (SearchModeSwitcher.mjs, UrlbarShared.LOCAL_SEARCH_MODES)
import bookmark from './icons/bookmark.svg?url';
import bookmarkBadge from './icons/badge-bookmark.svg?url';
import bookmarkCut from './icons/badge-bookmark-mask.svg?url';
import bing from './icons/engine-bing.png?url';
import ddg from './icons/engine-ddg.svg?url';
import ebay from './icons/engine-ebay.png?url';
import perplexity from './icons/engine-perplexity.svg?url';
import wikipedia from './icons/engine-wikipedia.png?url';
import firefox from './icons/icon32.png?url';
import glass from './icons/search-glass.svg?url';
import globe from './icons/defaultFavicon.svg?url';
import google from './icons/google-favicon.png?url';
import clock from './icons/history.svg?url';
import historyBadge from './icons/badge-history.svg?url';
import historyCut from './icons/badge-history-mask.svg?url';
import lightning from './icons/lightning-bolt.svg?url';
import mozilla from './icons/mozilla.svg?url';
import openTabs from './icons/open-tabs.svg?url';
import { history, type Mode, type Result, type Visit } from './session.svelte';
import { display, searchUrl } from './url';

/** default-bookmarks.html, the newest first */
export const BOOKMARKS: Visit[] = [
  { title: 'Get Involved', url: 'https://www.mozilla.org/contribute/', icon: mozilla },
  { title: 'Get Help', url: 'https://support.mozilla.org/products/firefox', icon: firefox },
  { title: 'Customize Firefox', url: 'https://support.mozilla.org/kb/customize-firefox-controls-buttons-and-toolbars', icon: firefox },
  { title: 'About Us', url: 'https://www.mozilla.org/about/', icon: mozilla },
];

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
const local = (name: string, icon: string, list: (text: string) => Result[] = () => []): Mode => ({
  name, icon, list, hint: 'Enter search terms', label: `Search ${name.toLowerCase()}`,
});
const pages = (from: Visit[], badge: string, cut: string) => (text: string): Result[] =>
  match(from, text).map((p) => ({ icon: globe, img: p.icon, title: p.title || display(p.url), url: display(p.url), to: p.url, badge: [badge, cut] }));
export const LOCAL: Mode[] = [
  local('Bookmarks', bookmark, pages(BOOKMARKS, bookmarkBadge, bookmarkCut)),
  local('Tabs', openTabs), // ponytail: lists nothing, until there is a real picture of its "Switch to Tab" rows
  local('History', clock, pages(history, historyBadge, historyCut)),
  local('Actions', lightning), // ponytail: lists nothing, Firefox shows its quick actions here
];
