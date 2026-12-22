// What opens from the toolbar, the tabs and New Tab, one lazy file for all of it
import Account from './Account.svelte';
import AllTabs from './AllTabs.svelte';
import AppMenu from './AppMenu.svelte';
import Engines from './Engines.svelte';
import Extensions from './Extensions.svelte';
import SiteProtection from './SiteProtection.svelte';

export { default as Customize } from './Customize.svelte';
export { ENGINES, LOCAL } from './engines';
export { default as NetError } from './NetError.svelte';
export { default as Shortcuts } from './Shortcuts.svelte';
export { default as Sidebar } from './Sidebar.svelte';
export { default as TabCard } from './TabCard.svelte';

/** Each opens from its own button. */
export default { menu: AppMenu, tabs: AllTabs, account: Account, extensions: Extensions, site: SiteProtection, engines: Engines };
