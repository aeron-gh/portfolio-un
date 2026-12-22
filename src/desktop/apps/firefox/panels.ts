// The toolbar's panels, one lazy file for all of them. Each opens from its own button.
import Account from './Account.svelte';
import AllTabs from './AllTabs.svelte';
import AppMenu from './AppMenu.svelte';
import Extensions from './Extensions.svelte';
import SiteProtection from './SiteProtection.svelte';

export default { menu: AppMenu, tabs: AllTabs, account: Account, extensions: Extensions, site: SiteProtection };
