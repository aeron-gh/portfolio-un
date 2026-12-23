import { expect, test, type Locator, type Page } from '@playwright/test';

// The Worker's page check, answered by host here, so no test reaches the network.
type Answer = { url: string; frame?: boolean; title?: string; icon?: string; error?: string };
async function answer(page: Page, byHost: Record<string, Answer>) {
  await page.route('**/api/page?*', (route) => {
    const url = new URL(route.request().url()).searchParams.get('url')!;
    return route.fulfill({ json: { title: '', icon: '', ...(byHost[new URL(url).hostname] ?? { url, error: 'dnsNotFound' }) } });
  });
}

const ff = (page: Page) => page.locator('.window[data-app="firefox"]').first();
const address = (page: Page) => ff(page).getByRole('textbox', { name: 'Search with Google or enter address' });

async function open(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.locator('.dock .tile[data-app="firefox"]').click();
  await expect(ff(page).locator('.newtab')).toBeVisible();
  await expect(address(page)).toBeFocused(); // keys pressed before this would go to the dock
}

// Two sites that load in a frame, and the page each one shows
async function sites(page: Page) {
  await answer(page, {
    'one.test': { url: 'https://one.test/', frame: true, title: 'Page One' },
    'two.test': { url: 'https://two.test/', frame: true, title: 'Page Two' },
  });
  await page.route(/^https:\/\/(one|two)\.test\//, (r) => r.fulfill({ contentType: 'text/html', body: '<h1>A page</h1>' }));
}
const menu = (page: Page) => ff(page).getByRole('menu').first();
const item = (page: Page, name: string) => ff(page).getByRole('menuitem', { name, exact: true });
const selectedText = (page: Page) =>
  address(page).evaluate((i: HTMLInputElement) => i.value.slice(i.selectionStart!, i.selectionEnd!));

async function visit(page: Page, typed: string) {
  await page.keyboard.press('Control+l');
  await page.keyboard.type(typed);
  await page.keyboard.press('Enter');
}

test('it opens on New Tab at its first size, with the keyboard in the address bar', async ({ page }) => {
  await open(page);
  await expect(ff(page)).toHaveAttribute('aria-label', 'Mozilla Firefox');
  await expect(address(page)).toBeFocused();
  await expect(ff(page).locator('.site .title')).toHaveText(['GitHub', 'LinkedIn', 'X', 'mraeron.tech', 'Docs', 'Résumé']);
  // browser-init.js: 90% of the 1080px screen is less than its 1040 limit
  await expect.poll(async () => (await ff(page).boundingBox())?.width).toBe(1280);
  expect((await ff(page).boundingBox())?.height).toBe(972);
});

test('a site that may be framed loads in the tab, and the window takes its title', async ({ page }) => {
  await answer(page, { 'example.com': { url: 'https://example.com/', frame: true, title: 'Example Domain' } });
  await page.route('https://example.com/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Example Domain</title><h1>Example</h1>' }));
  await open(page);
  await visit(page, 'example.com');
  await expect(ff(page).frameLocator('iframe').locator('h1')).toHaveText('Example');
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Example Domain');
  await expect(ff(page)).toHaveAttribute('aria-label', 'Example Domain — Mozilla Firefox');
  await expect(address(page)).not.toBeFocused(); // the loaded page takes the keyboard back
  await expect(ff(page).locator('.trust-label')).toHaveCount(0);
});

test('a plain http page is marked Not Secure', async ({ page }) => {
  await answer(page, { 'plain.test': { url: 'http://plain.test/', frame: true, title: 'Plain' } });
  await page.route('http://plain.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Plain</title>' }));
  await open(page);
  await visit(page, 'http://plain.test/');
  await expect(ff(page).locator('.trust-label')).toHaveText('Not Secure');
});

test('a site that refuses frames shows Firefox’s page and opens in the visitor’s own browser', async ({ page }) => {
  await answer(page, { 'github.com': { url: 'https://github.com/aeron-gh', frame: false, title: 'GitHub' } });
  await page.context().route('https://github.com/**', (r) => r.fulfill({ body: 'GitHub' }));
  await open(page);
  const popup = page.context().waitForEvent('page');
  await ff(page).locator('.site', { hasText: 'GitHub' }).locator('a').click();
  expect((await popup).url()).toBe('https://github.com/aeron-gh');
  await expect(ff(page).getByRole('heading', { name: 'Firefox Can’t Open This Page' })).toBeVisible();
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('GitHub');
});

test('a name that does not exist shows “This site can’t be reached”', async ({ page }) => {
  await answer(page, {});
  await open(page);
  await visit(page, 'nonexistent.invalid');
  await expect(ff(page).getByRole('heading', { name: 'This site can’t be reached' })).toBeVisible();
  await expect(ff(page).locator('strong', { hasText: 'nonexistent.invalid' })).toBeVisible();
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Problem loading page');
});

test('Ctrl+T opens a tab and Ctrl+W closes it; Ctrl+Shift+T brings back only a tab that showed a page', async ({ page }) => {
  await answer(page, {});
  await open(page);
  const tabs = ff(page).getByRole('tab');
  await page.keyboard.press('Control+t');
  await expect(tabs).toHaveCount(2);
  await page.keyboard.press('Control+w');
  await expect(tabs).toHaveCount(1);
  await page.keyboard.press('Control+Shift+t'); // nothing: Firefox keeps no tab that only showed New Tab
  await page.keyboard.press('Control+t');
  await expect(tabs).toHaveCount(2);
  await visit(page, 'nonexistent.invalid');
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Problem loading page');
  await page.keyboard.press('Control+w');
  await expect(tabs).toHaveCount(1);
  await page.keyboard.press('Control+Shift+t');
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Problem loading page');
  await expect(tabs).toHaveCount(1); // the lone New Tab made room for it
});

test('About Firefox opens from Help and Report, and Escape closes it', async ({ page }) => {
  await open(page);
  await ff(page).getByLabel('Open application menu').click();
  await ff(page).getByRole('button', { name: 'Help and Report' }).click();
  await ff(page).getByRole('button', { name: 'About Firefox' }).click();
  const about = page.locator('.window[aria-label="About Mozilla Firefox"]');
  await expect(about).toContainText('162.0 (64-bit)');
  await page.keyboard.press('Escape');
  await expect(about).toHaveCount(0);
});

test('a tab’s right-click menu works, opens its submenus on hover, and a press outside only closes it', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  const tabs = ff(page).getByRole('tab');
  await tabs.first().click({ button: 'right' });
  await item(page, 'New Tab to Right').click();
  await expect(tabs).toHaveCount(2);
  await tabs.first().click({ button: 'right' });
  await item(page, 'Move Tab').hover();
  await item(page, 'Move to End').click();
  await expect(tabs.last()).toHaveText('Page One');
  await tabs.last().click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true'); // a right click does not choose a tab
  const strip = (await tabs.last().boundingBox())!;
  await page.mouse.click(strip.x + 10, strip.y + 20); // the menu takes this press: that tab is not chosen
  await expect(menu(page)).toHaveCount(0);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
});

test('a menu works from the keyboard, also after a click inside a web page', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await ff(page).frameLocator('iframe').locator('h1').click(); // the frame has the keyboard now
  const tabs = ff(page).getByRole('tab');
  await tabs.first().click({ button: 'right' });
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await tabs.first().click({ button: 'right' });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); // New Tab to Right
  await expect(tabs).toHaveCount(2);
});

test('the bookmarks toolbar follows its setting and Ctrl+Shift+B', async ({ page }) => {
  await sites(page);
  await open(page);
  const bar = ff(page).getByRole('button', { name: 'Manage bookmarks…' });
  await expect(bar).toBeVisible();
  await visit(page, 'one.test');
  await expect(bar).toHaveCount(0);
  await ff(page).getByRole('button', { name: 'Reload' }).click({ button: 'right' });
  await item(page, 'Bookmarks Toolbar').hover();
  await expect(ff(page).getByRole('menuitemradio', { name: 'Only Show on New Tab' })).toBeChecked();
  await ff(page).getByRole('menuitemradio', { name: 'Always Show' }).click();
  await expect(bar).toBeVisible();
  await page.keyboard.press('Control+Shift+B');
  await expect(bar).toHaveCount(0);
});

test('a right click on Back lists the tab’s pages and goes to the one picked', async ({ page }) => {
  await sites(page);
  await open(page);
  const back = ff(page).getByRole('button', { name: 'Back' });
  await back.click({ button: 'right', force: true }); // it is greyed out
  await expect(menu(page)).toHaveCount(0); // one page only: Firefox shows no list
  await visit(page, 'one.test');
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Page One');
  await visit(page, 'two.test');
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Page Two');
  await back.click({ button: 'right' });
  await expect(menu(page).getByRole('menuitem')).toHaveText(['Page One', 'New Tab']);
  await expect(ff(page).getByRole('menuitemradio', { name: 'Page Two' })).toBeChecked();
  await item(page, 'New Tab').click();
  await expect(ff(page).locator('.panel.shown .newtab')).toBeVisible();
  await ff(page).getByRole('button', { name: 'Forward' }).click();
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Page One');
});

test('the address stays short on the first click and shows https:// on the second', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await address(page).click();
  expect(await selectedText(page)).toBe('one.test');
  await page.waitForTimeout(600); // longer than a double click
  await address(page).click();
  await expect(address(page)).toHaveValue('https://one.test/');
  expect(await selectedText(page)).toBe('');
  await page.keyboard.press('Escape'); // the list
  await page.keyboard.press('Escape'); // the field
  await expect(address(page)).toHaveValue('one.test');
  await page.keyboard.press('Control+l'); // the window still has the keyboard
  await expect(address(page)).toHaveValue('https://one.test/');
  expect(await selectedText(page)).toBe('https://one.test/');
});

test('a double click in the address takes one word, up to the dot', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await address(page).dblclick({ position: { x: 12, y: 10 } });
  await expect(address(page)).toHaveValue('https://one.test/');
  expect(await selectedText(page)).toBe('one');
});

test('the address bar’s menu copies, pastes and goes', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await address(page).click({ button: 'right' });
  await expect(item(page, 'Paste')).toBeDisabled(); // nothing copied yet
  await item(page, 'Copy').click();
  await page.keyboard.press('Control+t');
  await address(page).click({ button: 'right' });
  await item(page, 'Paste').click();
  await expect(address(page)).toHaveValue('https://one.test/'); // copied in full, though the bar shows one.test
  await page.keyboard.press('Control+a');
  await address(page).click({ button: 'right' });
  await item(page, 'Paste and Go').click();
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Page One');
});

test('the address is in the bar as soon as its page starts to load', async ({ page }) => {
  await sites(page);
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route('**/api/page*', (r) => held.then(() => r.fallback()));
  await open(page);
  await visit(page, 'one.test');
  await expect(address(page)).toHaveValue('http://one.test');
  answer();
  await expect(address(page)).toHaveValue('one.test');
});

test('each tab remembers if the address bar had the keyboard', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await page.keyboard.press('Control+t');
  await expect(address(page)).toBeFocused();
  await page.keyboard.press('Control+Tab');
  await expect(address(page)).not.toBeFocused();
  await page.keyboard.press('Control+Tab');
  await expect(address(page)).toBeFocused();
});

test('New Tab’s search box lights up, and the address bar takes over once something is typed', async ({ page }) => {
  await open(page);
  const box = ff(page).locator('.handoff');
  await box.click();
  await expect(box).toHaveClass(/caret/);
  await expect(ff(page).locator('.urlbar')).not.toHaveClass(/focused/);
  await page.keyboard.type('ubuntu');
  await expect(box).toHaveClass(/typing/);
  await expect(address(page)).toHaveValue('ubuntu');
  await expect(ff(page).getByRole('option')).toContainText('Search with Google');
});

test('a link under the pointer shows its address, and its menu opens it in a tab behind', async ({ page }) => {
  await sites(page);
  await open(page);
  const link = ff(page).locator('.site', { hasText: 'GitHub' }).locator('a');
  await link.hover();
  await expect(ff(page).locator('.link-box')).toHaveText('github.com/aeron-gh');
  await expect(ff(page).locator('.link-box')).toBeVisible();
  await link.click({ button: 'right' });
  await item(page, 'Open Link in New Tab').click();
  await expect(ff(page).getByRole('tab')).toHaveCount(2);
  await expect(ff(page).getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
});

test('the ☰ panel moves with the arrow keys and closes from its button', async ({ page }) => {
  await open(page);
  const button = ff(page).getByLabel('Open application menu');
  const panel = ff(page).getByRole('menu');
  await button.click();
  await expect(panel).toBeVisible();
  await button.click();
  await expect(panel).toHaveCount(0);
  await button.click();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect(ff(page).getByRole('button', { name: 'New Tab Ctrl+T' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ff(page).getByRole('tab')).toHaveCount(2);
});

test('a server that is not running on this computer gets its own hints', async ({ page }) => {
  await answer(page, { localhost: { url: 'http://localhost:3000/', error: 'connectionFailure' } });
  await open(page);
  await visit(page, 'localhost:3000');
  await expect(ff(page).locator('.list li')).toHaveText([
    'Nothing is accepting connections on port 3000. Check that your local server is running.',
    'If it is running, check that it is using port 3000.',
  ]);
  await expect(ff(page).getByRole('button', { name: 'Try Again' })).toBeFocused();
});

const panel = (page: Page) => ff(page).locator('.fx-panel');
const row = (page: Page, name: string | RegExp) => panel(page).getByRole('button', { name, exact: true });
const press = (page: Page, name: string) => ff(page).getByRole('button', { name, exact: true }).click();
const tabs = (page: Page) => ff(page).getByRole('tab');
const recent = (page: Page) => panel(page).locator('.view:not([inert]) h2 ~ .item .label');

test('☰ History lists the pages visited, newest first, and a click opens one here', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
  await visit(page, 'two.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page Two/);
  await visit(page, 'nosuch.test'); // an error page is not history
  await expect(ff(page)).toHaveAttribute('aria-label', /^Problem loading page/);
  await press(page, 'Open application menu');
  await row(page, 'History').click();
  await expect(recent(page)).toHaveText(['Page Two', 'Page One']);
  await expect(row(page, 'Recently Closed Tabs')).toBeDisabled();
  await row(page, 'Page One').click();
  await expect(panel(page)).toHaveCount(0);
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
  await expect(tabs(page)).toHaveCount(1);
  await press(page, 'Open application menu');
  await row(page, 'History').click();
  await expect(recent(page)).toHaveText(['Page One', 'Page Two']);
});

test('☰ History opens a closed tab again, and Back returns to the list before', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
  await page.keyboard.press('Control+t');
  await visit(page, 'two.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page Two/);
  await page.keyboard.press('Control+w');
  await expect(tabs(page)).toHaveCount(1);
  await press(page, 'Open application menu');
  await row(page, 'History').click();
  await row(page, 'Recently Closed Tabs').click();
  await expect(row(page, 'Reopen all tabs')).toBeVisible();
  await row(page, 'Back').click();
  await expect(row(page, 'Search History')).toBeVisible();
  await row(page, 'Recently Closed Tabs').click();
  await row(page, 'Page Two Ctrl+Shift+T').click();
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two']);
});

test('Reopen all tabs keeps a lone New Tab, and a closed tab’s own row does not', async ({ page }) => {
  await sites(page);
  await open(page);
  await page.keyboard.press('Control+t');
  await visit(page, 'one.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
  await page.keyboard.press('Control+w');
  await expect(tabs(page)).toHaveText(['New Tab']);
  await press(page, 'Open application menu');
  await row(page, 'History').click();
  await row(page, 'Recently Closed Tabs').click();
  await row(page, 'Reopen all tabs').click();
  await expect(tabs(page)).toHaveText(['New Tab', 'Page One']);
  await page.keyboard.press('Control+w');
  await page.keyboard.press('Control+Shift+t');
  await expect(tabs(page)).toHaveText(['Page One']);
  await page.keyboard.press('Control+t');
  await tabs(page).first().click({ button: 'middle' });
  await expect(tabs(page)).toHaveText(['New Tab']);
  await press(page, 'Open application menu');
  await row(page, 'History').click();
  await row(page, 'Recently Closed Tabs').click();
  await row(page, 'Page One Ctrl+Shift+T').click();
  await expect(tabs(page)).toHaveText(['Page One']);
});

test('☰ Bookmarks has Firefox’s own four, and shows the bookmarks toolbar', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page).locator('.bookmarks')).toHaveCount(0);
  await press(page, 'Open application menu');
  await row(page, 'Bookmarks').click();
  await expect(recent(page)).toHaveText(['Get Involved', 'Get Help', 'Customize Firefox', 'About Us']);
  await row(page, 'Show bookmarks toolbar').click();
  await expect(ff(page).locator('.bookmarks')).toBeVisible();
  await press(page, 'Open application menu');
  await row(page, 'Bookmarks').click();
  await expect(row(page, 'Hide bookmarks toolbar')).toBeVisible();
});

test('the arrow keys go into a list of the ☰ panel and out again', async ({ page }) => {
  await open(page);
  await press(page, 'Open application menu');
  await row(page, 'More Tools').focus();
  await page.keyboard.press('ArrowRight');
  await expect(row(page, 'Remote Debugging')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(row(page, 'More Tools')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

test('the tab list picks and closes tabs, and drops copies of the same page', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  for (const site of ['two.test', 'one.test']) {
    await page.keyboard.press('Control+t');
    await visit(page, site);
  }
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two', 'Page One']);
  await press(page, 'Search and manage tabs');
  await row(page, 'Close Duplicate Tabs').click();
  await expect(tabs(page)).toHaveText(['Page Two', 'Page One']); // the open one stays
  await press(page, 'Search and manage tabs');
  await expect(row(page, 'Close Duplicate Tabs')).toHaveCount(0);
  await row(page, 'Page Two').click();
  await expect(panel(page)).toHaveCount(0);
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page Two/);
  await press(page, 'Search and manage tabs');
  await row(page, 'Close Page Two').click();
  await expect(tabs(page)).toHaveText(['Page One']);
  await expect(panel(page)).toBeVisible(); // closing one keeps the list open
});

test('a tab’s right-click menu opens over the tab list, and Escape closes only the menu', async ({ page }) => {
  await open(page);
  await press(page, 'Search and manage tabs');
  await row(page, 'New Tab').click({ button: 'right' });
  await expect(item(page, 'Pin Tab')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(item(page, 'Pin Tab')).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
});

test('the shield turns tracking protection off for a site, and on again', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
  const toggle = panel(page).locator('.toggle');
  await press(page, 'Site protection');
  await expect(panel(page)).toContainText('Firefox is on guard');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(panel(page)).toHaveCount(0); // the page loads again without it
  await press(page, 'Site protection');
  await expect(panel(page)).toContainText('You turned off protections');
  await toggle.click();
  await press(page, 'Site protection');
  await expect(panel(page)).toContainText('Firefox is on guard');
  await row(page, 'Connection secure').click();
  await expect(panel(page).getByRole('heading', { name: 'Connection protections for one.test' })).toBeVisible();
});

test('the shield warns about a plain http page, and is greyed on an error page', async ({ page }) => {
  await answer(page, { 'plain.test': { url: 'http://plain.test/', frame: true, title: 'Plain' } });
  await page.route('http://plain.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>Plain</h1>' }));
  await open(page);
  await visit(page, 'http://plain.test/');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Plain/);
  await press(page, 'Site protection');
  await expect(panel(page)).toContainText('Your connection isn’t secure');
  await page.keyboard.press('Escape');
  await visit(page, 'nosuch.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Problem loading page/);
  await press(page, 'Site protection');
  await expect(panel(page)).toContainText('Connection failure');
  await expect(panel(page).locator('.toggle')).toBeDisabled();
});

test('one toolbar panel shows at a time, and its button closes it', async ({ page }) => {
  await open(page);
  await expect(ff(page).locator('.dot')).toBeVisible();
  await press(page, 'Account');
  await expect(panel(page)).toContainText('Sign in to sync');
  await expect(ff(page).locator('.dot')).toHaveCount(0); // seen once, the blue dot is gone
  await press(page, 'Extensions');
  await expect(panel(page)).toHaveCount(1);
  await expect(panel(page)).toContainText('A few extensions go a long way');
  await press(page, 'Extensions');
  await expect(panel(page)).toHaveCount(0);
});

const bar = (page: Page) => ff(page).locator('.panel.shown .findbar');
const field = (page: Page) => bar(page).getByRole('textbox', { name: 'Find in page' });
const counts = (page: Page) => bar(page).locator('.count');
const now = (page: Page) => page.evaluate(() => [...(CSS.highlights.get('fx-now') ?? [])].map(String));

test('Ctrl+F searches one of Firefox’s own pages, goes round at the end, and leaves the match selected', async ({ page }) => {
  await answer(page, {});
  await open(page);
  await visit(page, 'nosuch.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Problem loading page/);
  await page.keyboard.press('Control+f');
  await expect(field(page)).toBeFocused();
  await expect(bar(page).getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.keyboard.type('THE');
  await expect(counts(page)).toHaveText('1 of 5 matches');
  expect(await now(page)).toEqual(['the']);
  await page.keyboard.press('Shift+Enter');
  await expect(counts(page)).toHaveText(['5 of 5 matches', 'Reached top of page, continued from bottom']);
  await page.keyboard.press('Enter');
  await expect(counts(page)).toHaveText(['1 of 5 matches', 'Reached end of page, continued from top']);
  await page.keyboard.press('Control+g');
  await expect(counts(page)).toHaveText('2 of 5 matches');
  await page.keyboard.type('zzz'); // the field still has the keyboard
  await expect(counts(page)).toHaveText('Phrase not found');
  await field(page).fill('be reached');
  await expect(counts(page)).toHaveText('1 of 1 match');
  await page.keyboard.press('Escape');
  await expect(bar(page)).not.toHaveClass(/shown/);
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('be reached');
  expect(await now(page)).toEqual([]);
});

test('Find in Page reads a local file, and its tick boxes change what counts', async ({ page }) => {
  const html = '<title>Notes</title><p>Resume resume r&eacute;sum&eacute;s</p><p>re<b>sum</b>e</p><p>re</p><p>sume</p><script>"resume"</script>';
  await page.addInitScript((content) => localStorage.setItem('ubuntu.fs.v1', JSON.stringify({
    '/home/ubuntu/notes.html': { name: 'notes.html', kind: 'file', mime: 'text/html', content, size: content.length, mtime: '2026-01-01T00:00:00.000Z' },
  })), html);
  await open(page);
  await visit(page, 'file:///home/ubuntu/notes.html');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Notes/);
  await press(page, 'Open application menu');
  await panel(page).getByRole('button', { name: /^Find in Page/ }).click();
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('resume');
  await expect(counts(page)).toHaveText('1 of 4 matches');
  await page.keyboard.press('Alt+w');
  await expect(counts(page)).toHaveText('1 of 3 matches');
  await page.keyboard.press('Alt+w');
  await bar(page).getByRole('checkbox', { name: 'Match Diacritics' }).click();
  await expect(counts(page)).toHaveText('1 of 3 matches');
  await bar(page).getByRole('checkbox', { name: 'Match Case' }).click();
  await expect(counts(page)).toHaveText('1 of 2 matches');
});

test('Find in Page reads a page of this site, and Highlight All marks every match', async ({ page, baseURL }) => {
  await answer(page, { localhost: { url: `${baseURL}/hello`, frame: true, title: 'Hello' } });
  await page.route('**/hello', (r) => r.fulfill({ contentType: 'text/html', body: '<p>one two one</p><p hidden>one</p>' }));
  await open(page);
  await visit(page, `${baseURL}/hello`);
  await expect(ff(page).frameLocator('.panel.shown iframe').locator('p').first()).toBeVisible();
  await page.keyboard.press('Control+f');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('one');
  await expect(counts(page)).toHaveText('1 of 2 matches');
  await page.keyboard.press('Control+Enter');
  await expect(bar(page).getByRole('checkbox', { name: 'Highlight All' })).toBeChecked();
  const all = () => ff(page).locator('.panel.shown iframe').evaluate((f: HTMLIFrameElement) => (f.contentWindow as Window & typeof globalThis).CSS.highlights.get('fx-all')!.size);
  await expect.poll(all).toBe(2);
});

test('Find in Page says nothing about a page of another site, which it cannot read', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page).frameLocator('.panel.shown iframe').getByText('A page')).toBeVisible();
  await page.keyboard.press('Control+f');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('page');
  await page.keyboard.press('Enter');
  await expect(bar(page).getByRole('button', { name: 'Next' })).toBeEnabled();
  await expect(counts(page)).toHaveCount(0);
});

test('each tab has a find bar of its own, and a new one starts with the last search', async ({ page }) => {
  await answer(page, {});
  await open(page);
  await page.keyboard.press('Control+f');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('git');
  await expect(counts(page)).toHaveText('1 of 1 match');
  await page.keyboard.press('Control+t');
  await expect(tabs(page)).toHaveCount(2);
  await expect(bar(page)).toHaveCount(0);
  await page.keyboard.press('Control+f');
  await expect(field(page)).toHaveValue('git');
  await page.keyboard.press('Escape');
  await tabs(page).first().click();
  await expect(bar(page)).toHaveClass(/shown/);
});

test('the text of an error page can be selected, and Ctrl+F then looks for it', async ({ page }) => {
  await answer(page, {});
  await open(page);
  await visit(page, 'nosuch.test');
  await ff(page).getByText('Double-check the website address').dblclick({ position: { x: 20, y: 8 } });
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('Double');
  await page.keyboard.press('Control+f'); // the page has the keyboard now, not the address bar
  await expect(field(page)).toHaveValue('Double');
});

const card = (page: Page) => ff(page).getByRole('tooltip');

test('a tab under the pointer shows a card with its live page, which does not load again', async ({ page }) => {
  await sites(page);
  let loads = 0;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('https://one.test/', (r) => (loads++, r.fulfill({ contentType: 'text/html', body: '<h1>A page</h1>' })));
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page).frameLocator('iframe').getByText('A page')).toBeVisible();
  const frame = ff(page).locator('iframe');
  const full = await frame.boundingBox();
  await page.keyboard.press('Control+t');
  await expect(frame).toBeHidden();
  await tabs(page).first().hover();
  await expect(card(page)).toHaveText(/Page One\s*one\.test/);
  await expect(frame).toBeVisible();
  expect((await frame.boundingBox())!.width).toBeCloseTo(246, 0);
  await tabs(page).nth(1).hover(); // the card moves over at once, and the tab in front has no picture
  await expect(card(page)).toHaveText(/New Tab\s*about:newtab/);
  await expect(card(page).locator('.picture')).toHaveCount(0);
  await expect(frame).toBeHidden();
  await tabs(page).first().hover();
  await tabs(page).first().click();
  await expect(card(page)).toHaveCount(0);
  await expect(frame).toBeVisible();
  expect(await frame.boundingBox()).toEqual(full);
  expect(loads).toBe(1);
  expect(errors).toEqual([]);
});

test('the tab card stays away while a menu is open, and leaves with the pointer', async ({ page }) => {
  await open(page);
  await tabs(page).first().hover();
  await expect(card(page)).toBeVisible();
  await tabs(page).first().click({ button: 'right' });
  await expect(item(page, 'Pin Tab')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await address(page).hover();
  await tabs(page).first().hover();
  await expect(card(page)).toBeVisible();
  await address(page).hover();
  await expect(card(page)).toHaveCount(0);
});

test('the sidebar button shows the strip of tools, and its menu hides it', async ({ page }) => {
  await open(page);
  const strip = ff(page).getByRole('group', { name: 'Sidebar' });
  const button = ff(page).locator('.navbar').getByRole('button', { name: 'Sidebar' });
  await expect(strip).toHaveCount(0);
  await button.click();
  await expect(strip.getByRole('button')).toHaveCount(6);
  await expect(button).toHaveAttribute('title', 'Hide sidebar (Alt+Ctrl+Z)');
  await strip.getByRole('button', { name: 'History' }).click({ button: 'right' });
  await item(page, 'Hide Sidebar').click();
  await expect(strip).toHaveCount(0);
  await page.keyboard.press('Control+Alt+z');
  await expect(strip).toBeVisible();
});

const site = (page: Page, name: string) => ff(page).locator('.site', { hasText: name });
const button = (page: Page, name: string) => ff(page).getByRole('button', { name, exact: true });
const names = (page: Page) => ff(page).locator('.site .title');
const shortcut = (page: Page) => ff(page).getByRole('dialog');
async function more(page: Page, name: string, row: string) {
  await site(page, name).hover();
  await site(page, name).locator('.more').click();
  await button(page, row).click();
}
async function addShortcut(page: Page, url: string, title = '') {
  await button(page, 'Add Shortcut').click();
  await ff(page).getByPlaceholder('Enter a title').fill(title);
  await ff(page).getByPlaceholder('Type or paste a URL').fill(url);
  await button(page, 'Add').click();
}

test('a shortcut’s … menu edits it, adds one in front and takes it away', async ({ page }) => {
  await open(page);
  await more(page, 'LinkedIn', 'Edit');
  const title = ff(page).getByPlaceholder('Enter a title');
  await expect(title).toBeFocused();
  await expect(title).toHaveValue('LinkedIn');
  await expect(panel(page)).toHaveCount(0);
  await title.fill('Work');
  await button(page, 'Save').click();
  await expect(names(page)).toHaveText(['GitHub', 'Work', 'X', 'mraeron.tech', 'Docs', 'Résumé']);
  await more(page, 'X', 'Add New Shortcut');
  await ff(page).getByPlaceholder('Type or paste a URL').fill('www.example.com');
  await button(page, 'Add').click();
  await expect(names(page).first()).toHaveText('example');
  await more(page, 'Work', 'Dismiss');
  await more(page, 'GitHub', 'Unpin');
  await expect(names(page)).toHaveText(['example', 'X', 'mraeron.tech', 'Docs', 'Résumé']);
  await address(page).click(); // the address bar lists the same ones
  await expect(ff(page).getByRole('option').first()).toContainText('example');
});

test('the shortcut window refuses a bad address, and Escape or a press beside it closes it', async ({ page }) => {
  await open(page);
  await addShortcut(page, 'not a url');
  await expect(ff(page).getByRole('alert')).toHaveText('Valid URL required');
  await expect(ff(page).getByPlaceholder('Type or paste a URL')).toBeFocused();
  await button(page, 'Clear text').click();
  await expect(ff(page).getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(shortcut(page)).toHaveCount(0);
  await expect(button(page, 'Add Shortcut')).toBeFocused();
  await button(page, 'Add Shortcut').click();
  await shortcut(page).getByRole('heading').click();
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Add')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(ff(page).getByPlaceholder('Enter a title')).toBeFocused();
  const box = (await ff(page).locator('.newtab').boundingBox())!;
  await page.mouse.click(box.x + 40, box.y + 40);
  await expect(shortcut(page)).toHaveCount(0);
  await expect(names(page)).toHaveCount(6);
});

test('a full row shows the add button beside its last shortcut, and a ninth starts a second row', async ({ page }) => {
  await open(page);
  await addShortcut(page, 'one.test', 'One');
  await addShortcut(page, 'two.test', 'Two');
  await expect(button(page, 'Add Shortcut')).toHaveCSS('opacity', '1');
  await expect(ff(page).locator('.over')).toHaveCSS('opacity', '0');
  await site(page, 'Two').hover();
  await expect(ff(page).locator('.over')).toHaveCSS('opacity', '1');
  await addShortcut(page, 'three.test', 'Three');
  await expect(names(page)).toHaveCount(9);
  const top = async (name: string) => (await site(page, name).boundingBox())!.y;
  expect(await top('Three')).toBeGreaterThan(await top('Two'));
});

test('Delete from History asks first, and the shortcut stays', async ({ page }) => {
  await answer(page, { 'github.com': { url: 'https://github.com/aeron-gh', frame: true, title: 'My GitHub' } });
  await page.route(/^https:\/\/github\.com\//, (r) => r.fulfill({ contentType: 'text/html', body: 'A page' }));
  await open(page);
  await site(page, 'GitHub').locator('a').click();
  await expect(ff(page).locator('iframe')).toBeVisible();
  await page.keyboard.press('Control+t');
  const visited = async () => {
    await ff(page).getByLabel('Open application menu').click();
    await panel(page).getByRole('button', { name: 'History' }).click();
    return panel(page).getByRole('button', { name: 'My GitHub' });
  };
  await expect(await visited()).toBeVisible();
  await page.keyboard.press('Escape');
  await more(page, 'GitHub', 'Delete from History');
  await expect(shortcut(page)).toContainText('This action cannot be undone.');
  await shortcut(page).getByRole('button', { name: 'Delete from History' }).click();
  await expect(shortcut(page)).toHaveCount(0);
  await expect(names(page)).toHaveCount(6);
  await expect(await visited()).toHaveCount(0);
});

test('a shortcut’s menu opens upwards when there is no room below, and stays inside the page', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 1920, height: 780 });
  await page.locator('.newtab .scroll').evaluate((el) => el.scrollTo(0, 0));
  await site(page, 'GitHub').hover();
  const more = site(page, 'GitHub').locator('.more');
  await more.click();
  const [menuBox, dots, view] = await Promise.all([panel(page), more, ff(page).locator('.newtab')].map((l) => l.boundingBox()));
  expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(dots!.y + 1);
  expect(menuBox!.y).toBeGreaterThanOrEqual(view!.y);
});

test('the Customize panel takes the focus, keeps Tab inside, and gives the focus back', async ({ page }) => {
  await open(page);
  const pencil = button(page, 'Customize New Tab');
  await pencil.click();
  await expect(shortcut(page)).toHaveAccessibleName('Settings');
  await expect(button(page, 'Close menu')).toBeFocused();
  await expect(ff(page).locator('.customize')).toBeHidden(); // the panel covers it
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Manage more settings')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Close menu')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(shortcut(page)).toHaveCount(0);
  await expect(pencil).toBeFocused();
  await pencil.click();
  await button(page, 'Close menu').click();
  await expect(shortcut(page)).toHaveCount(0);
  await pencil.click();
  await expect(button(page, 'Close menu')).toBeFocused();
  const box = (await ff(page).locator('.newtab').boundingBox())!;
  expect(box.y % 1).toBe(0); // a page starts on a whole pixel, as in Firefox
  await page.mouse.click(box.x + 40, box.y + 40);
  await expect(shortcut(page)).toHaveCount(0);
});

test('the Customize panel hides the shortcuts, and sets how many rows of them show', async ({ page }) => {
  await open(page);
  for (const n of ['one', 'two', 'three']) await addShortcut(page, `${n}.test`, n);
  await expect(names(page)).toHaveCount(9);
  await button(page, 'Customize New Tab').click();
  const rows = ff(page).getByRole('combobox', { name: 'Number of rows' });
  await expect(rows).toHaveText('2'); // the ninth added a row
  await rows.click();
  await page.keyboard.press('ArrowUp'); // from the row in use, which is lit
  await page.keyboard.press('Enter');
  await expect(rows).toHaveText('1');
  await expect(names(page)).toHaveCount(8);
  await rows.click();
  await page.keyboard.press('Escape'); // only the list
  await expect(shortcut(page)).toBeVisible();
  await rows.press('ArrowDown');
  await expect(names(page)).toHaveCount(9);
  const toggle = ff(page).getByRole('switch', { name: 'Shortcuts' });
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(rows).toHaveCount(0);
  await expect(names(page)).toHaveCount(0);
  await toggle.click();
  await expect(names(page)).toHaveCount(9);
});

const picker = (page: Page) => ff(page).getByTitle(/, pick a search engine$/);
const addressField = (page: Page) => ff(page).locator('.urlbar input');
const engine = (page: Page, name: string) => ff(page).locator('.fx-panel').getByRole('button', { name, exact: true });
const results = (page: Page) => ff(page).locator('.urlbar .result');

test('the search engine button lists the engines, and the one picked searches once', async ({ page }) => {
  await answer(page, { 'www.ebay.com': { url: 'https://www.ebay.com/sch/?kw=old+radio', frame: true, title: 'old radio' } });
  await page.route('https://www.ebay.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>Results</h1>' }));
  await open(page);
  await expect(ff(page).locator('.urlbar')).toHaveClass(/focused/);
  await picker(page).click();
  await expect(ff(page).locator('.fx-panel .label')).toHaveText([
    'Google', 'Bing', 'DuckDuckGo', 'eBay', 'Perplexity', 'Wikipedia (en)', 'Bookmarks', 'Tabs', 'History', 'Actions', 'Settings',
  ]);
  await expect(ff(page).locator('.urlbar')).not.toHaveClass(/focused/); // the picker has the keyboard
  await engine(page, 'eBay').click();
  await expect(engine(page, 'eBay')).toHaveCount(0);
  await expect(picker(page)).toHaveText('eBay');
  await expect(addressField(page)).toBeFocused();
  await expect(addressField(page)).toHaveAttribute('placeholder', 'Enter search terms');
  await page.keyboard.type('old radio');
  await expect(results(page)).toHaveText(/old radio.*Search with eBay/);
  const asked = page.waitForRequest('https://www.ebay.com/sch/?kw=old+radio');
  await page.keyboard.press('Enter');
  await asked;
  await expect(ff(page).frameLocator('iframe').locator('h1')).toHaveText('Results');
  await expect(picker(page)).toHaveCount(0); // the page loaded, so the address is back
});

test('a middle click on an engine searches in a tab behind, and the picker stays', async ({ page }) => {
  await answer(page, { 'www.bing.com': { url: 'https://www.bing.com/search?q=cats', frame: true, title: 'cats' } });
  await page.route('https://www.bing.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await open(page);
  await page.keyboard.type('cats');
  await page.keyboard.press('Control+a'); // on Linux a middle click pastes what was last selected
  await page.keyboard.press('End');
  await picker(page).click();
  await engine(page, 'Bing').click({ button: 'middle' });
  await expect(ff(page).getByRole('tab')).toHaveCount(2);
  await expect(ff(page).getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(engine(page, 'Bing')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(engine(page, 'Bing')).toHaveCount(0);
  await expect(addressField(page)).toBeFocused();
  await expect(addressField(page)).toHaveValue('cats');
});

test('Bookmarks mode searches the bookmarks, and Backspace or × ends it', async ({ page }) => {
  await open(page);
  await picker(page).click();
  await engine(page, 'Bookmarks').click();
  await expect(results(page)).toHaveCount(4);
  await page.keyboard.type('mozilla get');
  await expect(results(page).locator('.title')).toHaveText(['Get Involved', 'Get Help']);
  await page.keyboard.press('Enter'); // no row is picked
  await expect(ff(page).locator('.newtab')).toBeVisible();
  await expect(picker(page)).toHaveText('Bookmarks');
  await page.keyboard.press('Home');
  await page.keyboard.press('Backspace');
  await expect(picker(page)).toHaveText('');
  await expect(addressField(page)).toHaveValue('mozilla get');
  await picker(page).click();
  await engine(page, 'History').click();
  await ff(page).locator('.urlbar').getByTitle('Close').click();
  await expect(picker(page)).toHaveText('');
  await expect(addressField(page)).toBeFocused();
});

test('Ctrl+K searches the web from any page, and each tab keeps its own mode', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(addressField(page)).toHaveValue('one.test');
  await page.keyboard.press('Control+k');
  await expect(picker(page)).toHaveText('Google');
  await expect(addressField(page)).toHaveValue('');
  await expect(addressField(page)).toHaveAttribute('placeholder', 'Search the Web');
  await page.keyboard.press('Control+t');
  await expect(picker(page)).toHaveText('');
  await page.keyboard.press('Alt+1');
  await expect(picker(page)).toHaveText('Google');
  await picker(page).click();
  await expect(engine(page, 'Bing')).toBeVisible();
  await ff(page).frameLocator('iframe:visible').locator('h1').click(); // the page takes the keyboard, and keeps it
  await expect(engine(page, 'Bing')).toHaveCount(0);
  await expect(addressField(page)).not.toBeFocused();
  await addressField(page).press('Escape');
  await expect(picker(page)).toHaveCount(0);
  await expect(addressField(page)).toHaveValue('one.test');
});

test('the engines can be picked with the keyboard alone', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Alt+ArrowDown');
  await expect(engine(page, 'Google')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(picker(page)).toHaveText('Bing');
  await expect(addressField(page)).toBeFocused();
  await page.keyboard.press('Control+ArrowDown');
  await expect(picker(page)).toHaveText('DuckDuckGo');
  await page.keyboard.press('Control+ArrowUp');
  await expect(picker(page)).toHaveText('Bing');
});

const list = (page: Page, name: string) => panel(page).getByRole('button', { name: new RegExp(`^${name}`) });
const titles = (page: Page) => results(page).locator('.title');

test('Tabs mode finds an open tab, and going there closes the empty tab left behind', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await page.keyboard.press('Control+t');
  await visit(page, 'two.test');
  await page.keyboard.press('Control+t');
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two', 'New Tab']);
  await page.keyboard.press('Control+Shift+a');
  await expect(picker(page)).toHaveText('Tabs');
  await expect(results(page)).toHaveText([/Page One\s*Switch to Tab/, /Page Two\s*Switch to Tab/]);
  await expect(ff(page).getByText('Firefox Suggest')).toHaveCount(0);
  await page.keyboard.type('two');
  await expect(titles(page)).toHaveText(['Page Two']);
  await expect(results(page).locator('strong')).toHaveText(['Two']); // the typed word is bold
  await expect(ff(page).getByText('Firefox Suggest')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two']);
  await expect(tabs(page).last()).toHaveAttribute('aria-selected', 'true');
  await press(page, 'Search and manage tabs');
  await row(page, /^Search All Tabs/).click();
  await expect(titles(page)).toHaveText(['Page One']); // not the tab in front
  await results(page).click();
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two']); // a tab with a page stays
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
});

test('Actions mode shows buttons, and the arrow keys pass over a greyed one', async ({ page }) => {
  await answer(page, { 'support.mozilla.org': { url: 'https://support.mozilla.org/', frame: true, title: 'Mozilla Support' } });
  await page.route('https://support.mozilla.org/**', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await open(page);
  await picker(page).click();
  await list(page, 'Actions').click();
  await expect(results(page)).toHaveCount(23);
  await page.keyboard.type('man');
  await expect(titles(page)).toHaveText(['Manage bookmarks', 'Manage AI controls', 'Manage settings']);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('mute');
  await expect(titles(page)).toHaveText(['Mute tabs playing audio']);
  await expect(results(page)).toBeDisabled();
  await page.keyboard.press('ArrowDown');
  await expect(results(page)).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('help');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(tabs(page)).toHaveText(['New Tab', 'Mozilla Support']);
});

test('a sign and a space start a search mode, and the menus lead to their lists', async ({ page }) => {
  await open(page);
  for (const [sign, name] of [['*', 'Bookmarks'], ['%', 'Tabs'], ['^', 'History'], ['>', 'Actions'], ['?', 'Google']]) {
    await page.keyboard.type(`${sign} `);
    await expect(picker(page)).toHaveText(name);
    await expect(addressField(page)).toHaveValue('');
    await expect(button(page, 'Go to the address in the Location Bar')).toBeVisible();
    await page.keyboard.press('Backspace');
    await expect(picker(page)).toHaveText('');
  }
  for (const [name, entry] of [['Bookmarks', 'Search bookmarks'], ['History', 'Search History']]) {
    await press(page, 'Open application menu');
    await row(page, name).click();
    await row(page, entry).click();
    await expect(picker(page)).toHaveText(name);
    await expect(addressField(page)).toBeFocused();
  }
});

test('typing fills in a known site, and Backspace takes the added part away', async ({ page }) => {
  await answer(page, { 'www.mozilla.org': { url: 'https://www.mozilla.org/', frame: true, title: 'Mozilla' } });
  await page.route('https://www.mozilla.org/**', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  // the bookmarks come late, and the first letter is typed before them
  await page.route(/_astro\/places\.[\w-]+\.js/, (r) => setTimeout(() => void r.continue(), 500));
  await open(page);
  await page.keyboard.type('w');
  await expect(addressField(page)).toHaveValue('www.mozilla.org/');
  expect(await selectedText(page)).toBe('ww.mozilla.org/');
  await expect(results(page).first()).toHaveText(/www\.mozilla\.org\s*•\s*Visit/);
  await expect(titles(page)).toHaveText(['www.mozilla.org', 'About Us', 'Get Involved', 'Customize Firefox']);
  await page.keyboard.press('Backspace');
  await expect(addressField(page)).toHaveValue('w');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('p'); // the start of "products", then inside "support", and never in https
  await expect(titles(page)).toHaveText(['p', 'Get Help', 'Customize Firefox']);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('MOZ');
  await expect(addressField(page)).toHaveValue('MOZilla.org/'); // what was typed stays as it is
  await page.keyboard.type('illa.org/ab');
  await expect(addressField(page)).toHaveValue('MOZilla.org/about/');
  await expect(results(page).first()).toHaveText(/About Us\s*•\s*mozilla\.org\/about\//);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('https://moz');
  await expect(addressField(page)).toHaveValue('https://mozilla.org/');
  await expect(titles(page)).toHaveText(['www.mozilla.org', 'About Us', 'Get Involved', 'Customize Firefox', 'Get Help']);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('mozilla x');
  await expect(addressField(page)).toHaveValue('mozilla x'); // two words are a search
  await page.keyboard.press('Control+a');
  await page.keyboard.type('moz');
  await page.keyboard.press('Enter');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Mozilla/);
  await page.keyboard.press('Control+l');
  await expect(addressField(page)).toHaveValue('https://www.mozilla.org/'); // with the www. the site has
});

test('suggestions come from bookmarks, history and open tabs, and the arrow keys write their address', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await page.keyboard.press('Control+t');
  await visit(page, 'two.test');
  await page.keyboard.press('Control+l');
  await page.keyboard.type('page two');
  await expect(titles(page)).toHaveText(['page two', 'Page Two']); // the tab in front is not one to switch to
  await expect(results(page).last()).not.toContainText('Switch to Tab');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('page:');
  await expect(titles(page)).toHaveText(['page:']);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('page');
  await expect(titles(page)).toHaveText(['page', 'Page Two', 'Page One']);
  await expect(results(page).last()).toContainText('Switch to Tab');
  await page.keyboard.press('ArrowDown');
  await expect(addressField(page)).toHaveValue('https://two.test/');
  await page.keyboard.press('ArrowUp');
  await expect(addressField(page)).toHaveValue('page');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(results(page)).toHaveCount(0);
  await expect(addressField(page)).toHaveValue('https://two.test/'); // Escape keeps the row's address
  await page.keyboard.press('Control+a');
  await page.keyboard.type('page');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
});

const star = (page: Page) => ff(page).locator('.box.star');
const editor = (page: Page) => panel(page).locator('.star');
const nameField = (page: Page) => editor(page).getByRole('textbox', { name: 'Name' });
const marked = (page: Page) => ff(page).locator('.bookmarks .items > .mark');
const starButton = (page: Page, name: string) => editor(page).getByRole('button', { name, exact: true });

test('the star saves a page to the bookmarks toolbar, which shows until the page changes', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(ff(page).locator('.bookmarks')).toHaveCount(0);
  await expect(star(page)).toHaveAttribute('title', 'Bookmark this page (Ctrl+D)');
  await star(page).click();
  await expect(editor(page).getByRole('heading')).toHaveText('Add bookmark');
  await expect(nameField(page)).toBeFocused();
  await expect(nameField(page)).toHaveValue('Page One');
  await expect(star(page)).toHaveAttribute('title', 'Edit this bookmark (Ctrl+D)'); // filled before it is saved
  await expect(ff(page).locator('.bookmarks')).toBeVisible();
  await page.keyboard.type('My page'); // the name is selected, so this takes its place
  await page.keyboard.press('Enter');
  await expect(panel(page)).toHaveCount(0);
  await expect(ff(page).getByRole('alert')).toHaveText('Saved to bookmarks');
  await expect(marked(page)).toHaveText(['My page']);
  await visit(page, 'two.test');
  await expect(ff(page).locator('.bookmarks')).toHaveCount(0);
  await expect(star(page)).toHaveAttribute('title', 'Bookmark this page (Ctrl+D)');
  await press(page, 'Open application menu');
  await row(page, 'Bookmarks').click();
  await expect(recent(page)).toHaveText(['My page', 'Get Involved', 'Get Help', 'Customize Firefox', 'About Us']);
  await row(page, 'My page').click();
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
});

test('Escape in the star’s panel saves nothing, and Remove bookmark takes it away', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(star(page)).toBeVisible();
  await page.keyboard.press('Control+d');
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(star(page)).toHaveAttribute('title', 'Bookmark this page (Ctrl+D)');
  await page.keyboard.press('Control+d');
  await starButton(page, 'Save').click();
  await page.keyboard.press('Control+d');
  await expect(editor(page).getByRole('heading')).toHaveText('Edit bookmark');
  await expect(starButton(page, 'Cancel')).toHaveCount(0);
  await nameField(page).fill('Other name');
  await page.keyboard.press('Escape');
  await expect(marked(page)).toHaveText(['Page One']);
  await star(page).click();
  await starButton(page, 'Remove bookmark').click();
  await expect(marked(page)).toHaveCount(0);
  await expect(star(page)).toHaveAttribute('title', 'Bookmark this page (Ctrl+D)');
});

test('a new bookmark saves itself after 3.5 seconds, but not under the pointer', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(star(page)).toBeVisible();
  await page.clock.install();
  await page.keyboard.press('Control+d');
  await expect(nameField(page)).toBeFocused();
  await editor(page).getByRole('heading').hover();
  await page.clock.fastForward(5000);
  await expect(editor(page)).toBeVisible();
  await page.mouse.move(400, 900);
  await page.clock.fastForward(3000);
  await expect(editor(page)).toBeVisible();
  await page.clock.fastForward(600);
  await expect(editor(page)).toHaveCount(0);
  await expect(marked(page)).toHaveText(['Page One']);
  await page.keyboard.press('Control+d'); // a saved one stays open
  await page.clock.fastForward(5000);
  await expect(editor(page)).toBeVisible();
});

test('a bookmark can go to Other Bookmarks, which gets a button on the toolbar', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await star(page).click();
  await editor(page).getByRole('combobox', { name: 'Location' }).click();
  await expect(ff(page).getByRole('menuitem')).toHaveText(['Bookmarks Toolbar', 'Bookmarks Menu', 'Other Bookmarks', 'Choose…']);
  await item(page, 'Choose…').click(); // the same folders as a tree, with the keyboard in it
  const folder = (name: string) => editor(page).getByRole('treeitem', { name });
  await expect(folder('Bookmarks Toolbar')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(folder('Other Bookmarks')).toHaveAttribute('aria-selected', 'true');
  await expect(editor(page).getByRole('combobox', { name: 'Location' })).toHaveText('Other Bookmarks');
  await starButton(page, 'Save').click();
  await page.keyboard.press('Control+t');
  await expect(marked(page)).toHaveText(['Other Bookmarks']);
  await marked(page).click();
  await item(page, 'Page One').click();
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page One/);
});

test('with Show editor when saving off, the star saves at once', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await star(page).click();
  await editor(page).getByRole('checkbox', { name: 'Show editor when saving' }).click();
  await starButton(page, 'Save').click();
  await visit(page, 'two.test');
  await expect(ff(page)).toHaveAttribute('aria-label', /^Page Two/);
  await star(page).click();
  await expect(ff(page).getByRole('alert')).toHaveText('Saved to bookmarks', { timeout: 2500 }); // sooner than the panel saves itself
  await expect(editor(page)).toHaveCount(0);
  await expect(marked(page)).toHaveText(['Page One', 'Page Two']);
  await star(page).click(); // a saved one still opens
  await expect(editor(page).getByRole('heading')).toHaveText('Edit bookmark');
});

test('the menu of a bookmark on the toolbar opens, edits, adds and deletes', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await star(page).click();
  await starButton(page, 'Save').click();
  await page.keyboard.press('Control+t');
  const choose = async (name: string) => {
    await marked(page).first().click({ button: 'right' });
    await item(page, name).click();
  };
  const dialog = ff(page).getByRole('dialog');
  const field = (name: string) => dialog.getByRole('textbox', { name });
  await choose('Edit Bookmark…');
  await expect(dialog).toHaveAccessibleName('Edit bookmark');
  await expect(field('Name')).toBeFocused();
  await expect(field('URL')).toHaveValue('https://one.test/');
  await field('Name').fill('Second');
  await field('URL').fill('two.test');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(marked(page)).toHaveText(['Second']);
  await choose('Add Bookmark…');
  await expect(field('Name')).toHaveValue('New Bookmark');
  const save = dialog.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await field('URL').fill('not an address');
  await expect(save).toBeDisabled();
  await field('URL').fill('two.test'); // the same page twice is allowed
  await save.click();
  await expect(marked(page)).toHaveText(['New Bookmark', 'Second']); // before the one that was right-clicked
  await choose('Open in New Tab');
  await expect(tabs(page)).toHaveText(['Page One', 'New Tab', 'Page Two']);
  await tabs(page).nth(1).click();
  await choose('Delete Bookmark');
  await expect(marked(page)).toHaveText(['Second']);
  await choose('Edit Bookmark…');
  await field('Name').fill('');
  await page.keyboard.press('Enter');
  await expect(marked(page)).toHaveText(['']); // only its icon
});

const listed = (page: Page) => ff(page).getByRole('menuitem');
const folderWindow = (page: Page) => ff(page).getByRole('dialog', { name: /bookmark folder$/ });
/** Saves a site with the star, on the toolbar or in the folder picked from the tree. */
async function saveSite(page: Page, address: string): Promise<void> {
  await visit(page, address);
  await expect(star(page)).toHaveAttribute('title', 'Bookmark this page (Ctrl+D)');
  await star(page).click();
  await starButton(page, 'Save').click();
}
/** Right-clicks a thing and picks a row of its menu, the last one that is open. */
async function pick(page: Page, on: Locator, name: string): Promise<void> {
  await on.click({ button: 'right' });
  await listed(page).filter({ hasText: name }).last().click();
}

test('Add Folder… puts a folder on the toolbar, and its list opens and takes bookmarks', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await page.keyboard.press('Control+t');
  await pick(page, marked(page).first(), 'Add Folder…');
  await expect(folderWindow(page)).toHaveAccessibleName('Add bookmark folder');
  await expect(folderWindow(page).getByRole('textbox')).toHaveCount(1);
  await expect(folderWindow(page).getByRole('textbox')).toHaveValue('New Folder');
  await page.keyboard.type('Work'); // the name is selected, so this takes its place
  await page.keyboard.press('Enter');
  await expect(marked(page)).toHaveText(['Work', 'Page One']);

  const work = marked(page).first();
  await work.click();
  await expect(listed(page)).toHaveText(['(Empty)']);
  await expect(listed(page)).toBeDisabled();
  const bookmark = ff(page).getByRole('dialog', { name: 'Add bookmark', exact: true });
  await ff(page).getByRole('menu').click({ button: 'right' }); // an empty list has the folder's own menu
  await expect(item(page, 'Open All Bookmarks')).toBeDisabled();
  await item(page, 'Add Bookmark…').click();
  await expect(listed(page)).toHaveCount(0);
  await bookmark.getByRole('textbox', { name: 'URL' }).fill('two.test');
  await page.keyboard.press('Enter');
  await expect(marked(page)).toHaveText(['Work', 'Page One']);
  await work.click();
  await expect(listed(page)).toHaveText(['New Bookmark']);
  await pick(page, listed(page).first(), 'Add Bookmark…');
  await bookmark.getByRole('textbox', { name: 'Name' }).fill('First');
  await bookmark.getByRole('textbox', { name: 'URL' }).fill('one.test');
  await page.keyboard.press('Enter');
  await work.click();
  await expect(listed(page)).toHaveText(['First', 'New Bookmark', 'Open All in Tabs']);
  await item(page, 'Open All in Tabs').click();
  await expect(tabs(page)).toHaveText(['Page One', 'New Tab', 'Page One', 'Page Two']);
  await expect(tabs(page).nth(2)).toHaveAttribute('aria-selected', 'true'); // the first new one shows
});

test('a folder’s menu renames, sorts and deletes it with all that is in it', async ({ page }) => {
  await sites(page);
  await open(page);
  await page.keyboard.press('Control+t');
  const blank = ff(page).locator('.bookmarks .items');
  const add = async (on: Locator, name: string) => {
    await pick(page, on, 'Add Folder…');
    await folderWindow(page).getByRole('textbox').fill(name);
    await folderWindow(page).getByRole('button', { name: 'Save' }).click();
  };
  await blank.click({ button: 'right', position: { x: 900, y: 12 } });
  await item(page, 'Add Folder…').click();
  await folderWindow(page).getByRole('button', { name: 'Save' }).click();
  await expect(marked(page)).toHaveText(['New Folder']);
  await pick(page, marked(page), 'Edit Folder…');
  await expect(folderWindow(page)).toHaveAccessibleName('Edit bookmark folder');
  await page.keyboard.type('Work');
  await page.keyboard.press('Enter');
  await expect(marked(page)).toHaveText(['Work']);

  await marked(page).click();
  await ff(page).getByRole('menu').click({ button: 'right' });
  await item(page, 'Add Folder…').click();
  await page.keyboard.type('Zebra');
  await page.keyboard.press('Enter');
  for (const name of ['Apple', 'Mango']) {
    await marked(page).click();
    await add(listed(page).filter({ hasText: 'Zebra' }), name);
  }
  await marked(page).click();
  await expect(listed(page)).toHaveText(['Apple', 'Mango', 'Zebra']);
  await add(listed(page).first(), 'Pear');
  await pick(page, marked(page), 'Sort By Name');
  await marked(page).click();
  await expect(listed(page)).toHaveText(['Apple', 'Mango', 'Pear', 'Zebra']);
  await item(page, 'Mango').hover(); // a folder in a folder opens beside it
  await expect(listed(page)).toHaveText(['Apple', 'Mango', 'Pear', 'Zebra', '(Empty)']);
  await item(page, 'Pear').click({ button: 'right' });
  await item(page, 'Delete Folder').click();
  await page.waitForTimeout(400); // longer than a submenu waits
  await expect(listed(page)).toHaveText(['Apple', 'Mango', 'Zebra']); // the list stays open after a delete, and Zebra's stays shut
  await page.keyboard.press('Escape');
  await expect(listed(page)).toHaveCount(0);
  await pick(page, marked(page), 'Delete Folder');
  await expect(marked(page)).toHaveCount(0);
});

test('Add Separator draws a line on the toolbar and in a list, and sorting stays between the lines', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await page.keyboard.press('Control+t');
  const blank = ff(page).locator('.bookmarks .items');
  const lines = blank.getByRole('separator');
  const order = (on: Locator) => on.evaluate((el) => [...el.children].map((c) => (c.getAttribute('role') === 'separator' ? '|' : c.textContent!.trim())));
  await pick(page, marked(page), 'Add Separator');
  await expect.poll(() => order(blank)).toEqual(['|', 'Page One']);
  await blank.click({ button: 'right', position: { x: 900, y: 12 } });
  await item(page, 'Add Separator').click();
  await expect.poll(() => order(blank)).toEqual(['|', 'Page One', '|']);
  await lines.first().click({ button: 'right' });
  await expect(listed(page)).toHaveText(['Delete', 'Cut', 'Copy', 'Paste', 'Add Bookmark…', 'Add Folder…', 'Add Separator', 'Bookmarks Toolbar', 'Manage Bookmarks']);
  await item(page, 'Delete').click();
  await expect.poll(() => order(blank)).toEqual(['Page One', '|']);

  await pick(page, marked(page), 'Add Folder…');
  await page.keyboard.type('Work');
  await page.keyboard.press('Enter');
  const work = marked(page).first();
  const list = ff(page).getByRole('menu');
  /** Adds a folder before what is right-clicked in the list. */
  const add = async (on: Locator, name: string) => {
    await on.click({ button: 'right' });
    await item(page, 'Add Folder…').click();
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
    await work.click();
  };
  await work.click();
  await add(list, 'Dog');
  await pick(page, item(page, 'Dog'), 'Add Separator');
  await expect(list).toHaveCount(1); // the list stays open
  await expect.poll(() => order(list)).toEqual(['|', 'Dog']);
  await add(list.getByRole('separator'), 'Zed');
  await add(list.getByRole('separator'), 'Ant');
  await add(item(page, 'Dog'), 'Eel');
  await expect.poll(() => order(list)).toEqual(['Zed', 'Ant', '|', 'Eel', 'Dog']);
  await page.keyboard.press('Escape');
  await work.click({ button: 'right' });
  await expect(item(page, 'Open All Bookmarks')).toBeDisabled(); // a line is no page
  await item(page, 'Sort By Name').click();
  await work.click();
  await expect.poll(() => order(list)).toEqual(['Ant', 'Zed', '|', 'Dog', 'Eel']);
  await list.getByRole('separator').click({ button: 'right' });
  await item(page, 'Delete').click();
  await expect.poll(() => order(list)).toEqual(['Ant', 'Zed', 'Dog', 'Eel']);
});

/** Presses on one thing and takes it to a part of another: x and y go from 0 to 1. */
async function dragTo(page: Page, from: Locator, to: Locator, x: number, y = 0.5, release = true): Promise<void> {
  const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 9, a.y + a.height / 2 - 2);
  await page.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 3 });
  if (release) await page.mouse.up();
}
const dropMark = (page: Page) => ff(page).locator('.drop-mark');
const dropCursor = (page: Page) => page.evaluate(() => document.documentElement.style.getPropertyValue('--dnd-cursor'));
async function addFolder(page: Page, on: Locator, name: string): Promise<void> {
  await pick(page, on, 'Add Folder…');
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
}

test('a bookmark is dragged along the toolbar, and a pin shows where it goes', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await saveSite(page, 'two.test');
  await page.keyboard.press('Control+t');
  const bar = marked(page);
  const [one, two] = [bar.filter({ hasText: 'Page One' }), bar.filter({ hasText: 'Page Two' })];
  await expect(bar).toHaveText(['Page One', 'Page Two']);

  await dragTo(page, two, one, 0.3, 0.5, false);
  const [pin, edge] = [(await dropMark(page).boundingBox())!, (await one.boundingBox())!];
  expect(Math.abs(pin.x + 4 - edge.x)).toBeLessThanOrEqual(0.5); // its middle is on the edge
  expect(await dropCursor(page)).toBe('move');
  const ring = ff(page).locator('.urlbar.focused .row-input');
  await expect(ring).toHaveCSS('outline-style', 'none'); // the drag has the keys
  await expect(two).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(ring).toHaveCSS('outline-style', 'solid');
  await expect(dropMark(page)).toHaveCount(0);
  await expect(bar).toHaveText(['Page One', 'Page Two']);

  await dragTo(page, two, one, 0.3);
  await expect(bar).toHaveText(['Page Two', 'Page One']);
  await dragTo(page, two, one, 0.7);
  await expect(bar).toHaveText(['Page One', 'Page Two']);
  await dragTo(page, one, ff(page).locator('.bookmarks .items'), 0.8); // past the last one
  await expect(bar).toHaveText(['Page Two', 'Page One']);
  await expect(tabs(page)).toHaveCount(2); // a drag is no click

  await page.keyboard.down('Control');
  await dragTo(page, one, two, 0.3, 0.5, false);
  expect(await dropCursor(page)).toBe('copy');
  await page.mouse.up();
  await page.keyboard.up('Control');
  await expect(bar).toHaveText(['Page One', 'Page Two', 'Page One']);

  await pick(page, two, 'Add Separator');
  const line = ff(page).locator('.bookmarks').getByRole('separator');
  await line.click({ button: 'right' });
  await expect(ff(page).getByRole('menu').locator(':scope > *').first()).toHaveRole('separator');
  await page.keyboard.press('Escape');
  await dragTo(page, line, bar.first(), 0.3);
  expect((await line.boundingBox())!.x).toBeLessThan((await bar.first().boundingBox())!.x);
});

test('a bookmark goes into a folder dropped on its middle, and a folder held under it opens', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await saveSite(page, 'two.test');
  await page.keyboard.press('Control+t');
  const bar = marked(page);
  const work = bar.filter({ hasText: 'Work' });
  await addFolder(page, bar.last(), 'Work');
  await expect(bar).toHaveText(['Page One', 'Work', 'Page Two']);
  await dragTo(page, bar.first(), work, 0.9); // the last quarter is after it
  await expect(bar).toHaveText(['Work', 'Page One', 'Page Two']);
  await dragTo(page, bar.nth(1), work, 0.1);
  await expect(bar).toHaveText(['Page One', 'Work', 'Page Two']);

  await dragTo(page, bar.first(), work, 0.5, 0.5, false);
  await expect(dropMark(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(bar).toHaveText(['Work', 'Page Two']);
  await expect(listed(page)).toHaveText(['Page One']); // it opens all the same
  await page.keyboard.press('Escape');

  await dragTo(page, bar.nth(1), work, 0.5, 0.5, false);
  await expect(listed(page)).toHaveText(['Page One']);
  const row = (await listed(page).boundingBox())!;
  await page.mouse.move(row.x + 20, row.y + 4, { steps: 3 });
  const line = (await dropMark(page).boundingBox())!;
  expect(Math.abs(line.y + 1 - row.y)).toBeLessThanOrEqual(0.5);
  expect(line.height).toBe(2);
  await page.mouse.up();
  await expect(bar).toHaveText(['Work']);
  await expect(listed(page)).toHaveText(['Page Two', 'Page One', 'Open All in Tabs']); // and the list stays
  await expect(listed(page).first()).not.toHaveClass(/active/); // it came under a pointer that did not move
  await page.mouse.move(row.x + 22, row.y + 6);
  await expect(listed(page).first()).toHaveClass(/active/);
  await dragTo(page, listed(page).first(), listed(page).nth(1), 0.3, 0.8);
  await expect(listed(page)).toHaveText(['Page One', 'Page Two', 'Open All in Tabs']);
  await dragTo(page, listed(page).first(), ff(page).locator('.bookmarks .items'), 0.8); // out of the list
  await expect(bar).toHaveText(['Work', 'Page One']);
  await expect(listed(page)).toHaveText(['Page Two']);

  await page.keyboard.press('Escape');
  for (const name of ['Ant', 'Bee']) {
    await work.click();
    await addFolder(page, item(page, 'Page Two'), name);
  }
  await work.click();
  await dragTo(page, item(page, 'Page Two'), item(page, 'Ant'), 0.3, 0.1);
  await expect(listed(page)).toHaveText(['Page Two', 'Ant', 'Bee']);
  await dragTo(page, item(page, 'Page Two'), item(page, 'Ant'), 0.3, 0.5); // the rows move up, and Ant is still the one that opens
  await expect(listed(page)).toHaveText(['Ant', 'Bee', 'Page Two']);
});

test('a folder under a drag closes when the pointer goes on, and never goes into itself', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await page.keyboard.press('Control+t');
  const bar = marked(page);
  const [one, work, fun] = ['Page One', 'Work', 'Fun'].map((hasText) => bar.filter({ hasText }));
  await addFolder(page, one, 'Work');
  await addFolder(page, one, 'Fun');
  await expect(bar).toHaveText(['Work', 'Fun', 'Page One']);
  await dragTo(page, one, work, 0.5, 0.5, false);
  await expect(work).toHaveClass(/open/);
  const over = (await fun.boundingBox())!;
  await page.mouse.move(over.x + over.width / 2, over.y + 8, { steps: 3 });
  await expect(work).not.toHaveClass(/open/);
  await expect(fun).toHaveClass(/open/);
  const plain = (await one.boundingBox())!;
  await page.mouse.move(plain.x + 10, plain.y + 8, { steps: 3 }); // on a bookmark, at once
  await expect(listed(page)).toHaveCount(0);
  await expect(dropMark(page)).toHaveCount(1);
  await page.mouse.move(over.x + over.width / 2, over.y + 8, { steps: 3 });
  await expect(fun).toHaveClass(/open/);
  await page.mouse.move(over.x + 300, over.y + 300, { steps: 3 }); // and off the toolbar, a little later
  expect(await dropCursor(page)).toBe('no-drop');
  await expect(listed(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(bar).toHaveText(['Work', 'Fun', 'Page One']);

  await dragTo(page, fun, work, 0.5); // a folder into a folder
  await expect(bar).toHaveText(['Work', 'Page One']);
  await expect(listed(page)).toHaveText(['Fun']);
  await page.keyboard.press('Escape');
  await dragTo(page, work, work, 0.9, 0.5, false);
  expect(await dropCursor(page)).toBe('no-drop');
  await page.mouse.up();
  await expect(bar).toHaveText(['Work', 'Page One']);
  await dragTo(page, one, work, 0.5, 0.5, false);
  await expect(listed(page)).toHaveText(['Fun']);
  const inner = (await listed(page).boundingBox())!;
  await page.mouse.move(inner.x + 20, inner.y + inner.height / 2, { steps: 3 }); // the folder in the folder opens too
  await expect(listed(page)).toHaveText(['Fun', '(Empty)']);
  await page.mouse.up();
  await expect(listed(page)).toHaveText(['Fun', 'Page One']);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  const w = (await work.boundingBox())!;
  await page.mouse.move(w.x + 20, w.y + 8);
  await page.mouse.down();
  await page.mouse.move(w.x + 22, w.y + 24, { steps: 3 }); // pulled down, it opens and stays
  await expect(page.locator('.dnd-picture')).toHaveCount(0);
  await expect(listed(page)).toHaveText(['Fun']);
  await page.mouse.up();
});

test('Other Bookmarks takes a drop on its middle; before it is the end of the toolbar, and after it the start', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await visit(page, 'two.test');
  await star(page).click();
  await editor(page).getByRole('combobox', { name: 'Location' }).click();
  await item(page, 'Other Bookmarks').click();
  await starButton(page, 'Save').click();
  await page.keyboard.press('Control+t');
  const bar = marked(page);
  const [one, other] = ['Page One', 'Other Bookmarks'].map((hasText) => bar.filter({ hasText }));
  await addFolder(page, one, 'Work');
  await expect(bar).toHaveText(['Work', 'Page One', 'Other Bookmarks']);
  await dragTo(page, one, other, 0.9);
  await expect(bar).toHaveText(['Page One', 'Work', 'Other Bookmarks']);
  await dragTo(page, one, other, 0.1);
  await expect(bar).toHaveText(['Work', 'Page One', 'Other Bookmarks']);
  await dragTo(page, one, other, 0.5);
  await expect(bar).toHaveText(['Work', 'Other Bookmarks']);
  await expect(listed(page)).toHaveText(['Page Two', 'Page One', 'Open All in Tabs']);
});

test('Cut moves a bookmark once it is pasted, Copy makes more of them, and an address becomes a bookmark', async ({ page }) => {
  await sites(page);
  await open(page);
  await saveSite(page, 'one.test');
  await page.keyboard.press('Control+t');
  const bar = marked(page);
  const [one, work] = ['Page One', 'Work'].map((hasText) => bar.filter({ hasText }).first());
  const blank = (name: string) => ff(page).locator('.bookmarks .items').click({ button: 'right', position: { x: 900, y: 12 } }).then(() => item(page, name).click());
  const canPaste = async (yes: boolean) => {
    await bar.first().click({ button: 'right' });
    await expect(item(page, 'Paste')).toBeEnabled({ enabled: yes });
    await page.keyboard.press('Escape');
  };
  await addFolder(page, one, 'Work');
  await canPaste(false);
  await pick(page, one, 'Cut');
  await expect(bar).toHaveText(['Work', 'Page One']); // it stays until it is pasted
  await canPaste(true);
  await work.click();
  await ff(page).getByRole('menu').click({ button: 'right' });
  await item(page, 'Paste').click();
  await expect(bar).toHaveText(['Work']);
  await expect(listed(page)).toHaveText(['Page One']); // the list stays open
  await page.keyboard.press('Escape');
  await canPaste(false); // a cut can be pasted once

  await work.click();
  await pick(page, listed(page).first(), 'Copy');
  await page.keyboard.press('Escape');
  await blank('Paste');
  await blank('Paste');
  await expect(bar).toHaveText(['Work', 'Page One', 'Page One']);
  await pick(page, work, 'Copy');
  await blank('Paste'); // a folder brings what is in it
  await expect(bar).toHaveText(['Work', 'Page One', 'Page One', 'Work']);
  await bar.last().click();
  await expect(listed(page)).toHaveText(['Page One']);
  await page.keyboard.press('Escape');

  await pick(page, work, 'Cut');
  await work.click();
  await pick(page, listed(page).first(), 'Paste'); // not into itself
  await expect(listed(page)).toHaveText(['Page One']);
  await expect(bar).toHaveCount(4);
  await page.keyboard.press('Escape');
  await pick(page, bar.nth(1), 'Copy');
  await pick(page, bar.nth(1), 'Delete Bookmark');
  await blank('Paste'); // and nothing comes back from the dead
  await expect(bar).toHaveText(['Work', 'Page One', 'Work']);

  await visit(page, 'two.test');
  await expect(tabs(page).last()).toHaveText('Page Two');
  await page.keyboard.press('Control+l');
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+t');
  await pick(page, one, 'Paste');
  await expect(bar).toHaveText(['Work', 'https://two.test/', 'Page One', 'Work']);
  await page.keyboard.press('Control+l');
  await page.keyboard.type('https://new.test'); // never visited, so nothing is filled in
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Escape'); // the suggestions are over the toolbar
  await blank('Paste');
  await expect(bar.last()).toHaveAttribute('title', 'https://new.test\nhttps://new.test/'); // the name as it was copied, the address in full
});

test('the page’s icon in the address bar is dragged to the bookmarks, and its panel waits for the click', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test/a');
  await expect(tabs(page)).toHaveText('Page One');
  await page.keyboard.press('Control+Shift+b');
  const [bar, items, shield] = [marked(page), ff(page).locator('.bookmarks .items'), button(page, 'Site protection')];
  await shield.hover();
  await page.mouse.down();
  await page.waitForTimeout(150);
  await expect(panel(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(panel(page)).toContainText('Firefox is on guard');
  await shield.click();
  await expect(panel(page)).toHaveCount(0);

  await dragTo(page, shield, items, 0.4, 0.5, false);
  await expect(page.locator('.dnd-picture')).toHaveText('https://one.test/'); // where the site ended up
  await expect(dropMark(page)).toHaveCount(1);
  await page.mouse.up();
  await expect(bar).toHaveText(['Page One']);
  await expect(bar).toHaveAttribute('title', 'Page One\nhttps://one.test/');
  await expect(panel(page)).toHaveCount(0); // a drag is no click
  await expect(star(page)).toHaveAttribute('title', 'Edit this bookmark (Ctrl+D)');
  await dragTo(page, shield, bar, 0.2);
  await expect(bar).toHaveText(['Page One', 'Page One']); // each drop makes one more
});

test('a New Tab shortcut dragged to the toolbar becomes a bookmark, and gets the site’s icon once visited', async ({ page }) => {
  const icon = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
  await answer(page, { 'github.com': { url: 'https://github.com/aeron-gh', frame: true, title: 'A page', icon } });
  await page.route('https://github.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>A page</h1>' }));
  await open(page);
  const [bar, items, github] = [marked(page), ff(page).locator('.bookmarks .items'), site(page, 'GitHub').locator('a')];
  await dragTo(page, github, items, 0.4, 0.5, false);
  await expect(page.locator('.dnd-picture .title')).toHaveText('GitHub');
  const words = (await items.locator('.empty').boundingBox())!;
  expect(Math.abs((await dropMark(page).boundingBox())!.x + 4 - words.x - words.width)).toBeLessThanOrEqual(2); // after "For quick access…"
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(bar).toHaveCount(0);
  await dragTo(page, github, items, 0.4);
  await expect(bar).toHaveText(['GitHub']);
  await expect(bar).toHaveAttribute('title', 'GitHub\nhttps://github.com/aeron-gh');
  await expect(bar.locator('img')).toHaveCount(0); // never visited
  await expect(ff(page).locator('.newtab')).toBeVisible(); // a drag is no click
  await expect(names(page).first()).toHaveText('GitHub'); // the shortcut stays

  await github.click();
  await expect(tabs(page)).toHaveText('A page');
  await page.keyboard.press('Control+t');
  await expect(bar.locator('img')).toHaveAttribute('src', icon);
  await dragTo(page, github, bar, 0.9);
  await expect(bar.locator('img')).toHaveCount(2);
});

test('a tab is dragged along the strip, the others make room, and no page loads again', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(tabs(page)).toHaveText(['Page One']);
  await page.keyboard.press('Control+t');
  await visit(page, 'two.test');
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two']);
  await page.keyboard.press('Control+t');
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two', 'New Tab']);
  const site = (host: string) => page.frames().find((f) => f.url().includes(host))!;
  for (const host of ['one', 'two']) await site(host).evaluate(() => void ((window as { kept?: boolean }).kept = true));
  const box = (await tabs(page).first().boundingBox())!;
  const [x, y] = [box.x + 40, box.y + 22];
  const pull = async (at: number, by: number) => {
    await page.mouse.move(x + at * box.width, y);
    await page.mouse.down();
    await page.mouse.move(x + at * box.width + Math.sign(by) * 9, y);
    await page.mouse.move(x + (at + by) * box.width, y, { steps: 4 });
  };
  const left = async (name: string) => ((await tabs(page).filter({ hasText: name }).boundingBox())!.x - box.x) / box.width;

  await pull(0, 0.7);
  await page.waitForTimeout(250);
  expect(await left('Page One')).toBeCloseTo(0.7, 1); // it follows the pointer
  expect(await left('Page Two')).toBeCloseTo(1, 1); // 80% of it must be covered
  const picture = (await page.locator('.dnd-picture').boundingBox())!;
  expect([picture.width, picture.height]).toEqual([162, 100]); // 160 × 90 in a panel's box
  expect(picture.x).toBeCloseTo(x + 0.7 * box.width + 20, 0);
  await page.mouse.move(x + 0.9 * box.width, y);
  await expect.poll(() => left('Page Two')).toBeCloseTo(0, 1);
  expect(await dropCursor(page)).toBe('move');
  await page.mouse.move(x + 0.9 * box.width, y + 200);
  expect(await dropCursor(page)).toBe('no-drop');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(tabs(page)).toHaveText(['Page One', 'Page Two', 'New Tab']);
  expect(await left('Page Two')).toBeCloseTo(1, 1);

  await pull(0, 0.9);
  await page.mouse.up();
  await expect(tabs(page)).toHaveText(['Page Two', 'Page One', 'New Tab']);
  await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => left('Page One')).toBeCloseTo(1, 2);
  await pull(2, -2.1); // past the first one: it stops at the edge
  expect(await left('New Tab')).toBeCloseTo(0, 1);
  await page.mouse.up();
  await expect(tabs(page)).toHaveText(['New Tab', 'Page Two', 'Page One']);
  await pull(0, 2.5);
  await page.mouse.up();
  await expect(tabs(page)).toHaveText(['Page Two', 'Page One', 'New Tab']);
  for (const host of ['one', 'two']) expect(await site(host).evaluate(() => (window as { kept?: boolean }).kept)).toBe(true);

  const close = (await button(page, 'Close tab').first().boundingBox())!;
  await page.mouse.move(close.x + 8, close.y + 8);
  await page.mouse.down();
  await page.mouse.move(close.x + 60, close.y + 8, { steps: 3 });
  await expect(page.locator('.dnd-picture')).toHaveCount(0); // its close button does not drag it
  await page.mouse.up();
  await expect(tabs(page)).toHaveCount(3);
});

test('a tab dropped on the bookmarks toolbar becomes a bookmark, and stays in the strip', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(tabs(page)).toHaveText(['Page One']);
  await page.keyboard.press('Control+Shift+b');
  await page.keyboard.press('Control+t');
  const [bar, items, one] = [marked(page), ff(page).locator('.bookmarks .items'), tabs(page).first()];
  await addFolder(page, items, 'Work');
  const home = (await one.boundingBox())!;

  await dragTo(page, one, items, 0.5, 0.5, false);
  await expect(dropMark(page)).toHaveCount(1);
  expect(await dropCursor(page)).toBe('move');
  await page.mouse.move(home.x + 60, home.y + 20); // back in the strip
  await expect(dropMark(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(bar).toHaveText(['Work']);

  await dragTo(page, one, items, 0.5);
  await expect(bar).toHaveText(['Work', 'Page One']);
  await expect(bar.last()).toHaveAttribute('title', 'Page One\nhttps://one.test/');
  await expect(tabs(page)).toHaveText(['Page One', 'New Tab']);
  expect((await one.boundingBox())!.x).toBeCloseTo(home.x, 0);

  await dragTo(page, one, bar.first(), 0.5, 0.5, false); // held over a folder, it opens
  await expect(item(page, '(Empty)')).toBeVisible();
  const row = (await item(page, '(Empty)').boundingBox())!;
  await page.mouse.move(row.x + 20, row.y + 10, { steps: 3 });
  await page.mouse.up();
  await expect(listed(page)).toHaveText(['Page One']);
  await expect(bar).toHaveText(['Work', 'Page One']);
});

test('a tab pulled out of the strip gets a window like its old one, with its history, and goes back into a strip', async ({ page }) => {
  await sites(page);
  await open(page);
  const wins = page.locator('.window[data-app="firefox"]');
  const names = (n: number) => wins.nth(n).getByRole('tab');
  const place = async (n: number) => (await wins.nth(n).boundingBox())!;
  const pull = async (from: Locator, x: number, y: number, release = true) => {
    const at = (await from.boundingBox())!;
    await page.mouse.move(at.x + 60, at.y + 22);
    await page.mouse.down();
    await page.mouse.move(at.x + 75, at.y + 22);
    await page.mouse.move(x, y, { steps: 4 });
    if (release) await page.mouse.up();
  };
  await visit(page, 'one.test');
  await expect(names(0)).toHaveText(['Page One']);
  await visit(page, 'two.test');
  await expect(names(0)).toHaveText(['Page Two']);
  const old = await place(0);
  await pull(names(0).first(), old.x + 500, old.y + 400);
  await page.waitForTimeout(400);
  await expect(wins).toHaveCount(1); // an only tab stays
  expect(await place(0)).toEqual(old);

  await page.keyboard.press('Control+t');
  await pull(names(0).first(), old.x + 500, old.y + 64); // within one and a half strips
  await page.waitForTimeout(400);
  await pull(names(0).first(), old.x + 500, old.y + 400, false);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(wins).toHaveCount(1);
  await expect(names(0)).toHaveText(['Page Two', 'New Tab']);

  await pull(names(0).first(), old.x + 500, old.y + 68);
  await expect(names(0)).toHaveText(['New Tab']);
  await expect(names(1)).toHaveText(['Page Two']);
  await expect.poll(() => place(1)).toEqual({ ...old, x: old.x + 50 }); // the desktop places it, not the pointer
  await wins.nth(1).getByRole('button', { name: 'Back', exact: true }).click();
  await expect(names(1)).toHaveText(['Page One']);

  await page.mouse.move(old.x + 750, old.y + 22);
  await page.mouse.down();
  await page.mouse.move(old.x + 750, old.y + 322, { steps: 4 }); // the new window makes the old strip free
  await page.mouse.up();
  await pull(names(1).first(), old.x + 700, old.y + 22, false);
  const pin = async () => (await wins.nth(0).locator('.tab-pin').boundingBox())!.x + 6;
  const left = (await names(0).first().boundingBox())!;
  expect(await pin()).toBeCloseTo(left.x + left.width, 0); // after the last one
  await page.mouse.move(left.x + 100, old.y + 22);
  expect(await pin()).toBeCloseTo(left.x, 0);
  expect((await names(0).first().boundingBox())!.x).toBe(left.x); // no tab makes room
  expect(await dropCursor(page)).toBe('move');
  await page.mouse.up();
  await expect(wins).toHaveCount(1); // the last tab closes its window
  await expect(names(0)).toHaveText(['Page One', 'New Tab']);
  await expect(names(0).first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.tab-pin')).toHaveCount(0);

  await names(0).first().click({ button: 'right' });
  await item(page, 'Move Tab').click();
  await item(page, 'Move to New Window').click();
  await expect(names(1)).toHaveText(['Page One']);
  await wins.nth(1).getByRole('button', { name: 'Forward', exact: true }).click();
  await expect(names(1)).toHaveText(['Page Two']);
  await wins.nth(1).getByRole('button', { name: 'Maximize' }).click();
  await page.keyboard.press('Control+n');
  await expect(wins.nth(2)).toHaveClass(/maximized/); // every new window is like the last one
});

test('with one folder open, the pointer opens the next one, and the keyboard walks its list', async ({ page }) => {
  await sites(page);
  await open(page);
  await page.keyboard.press('Control+t');
  for (const name of ['Work', 'Fun']) {
    await ff(page).locator('.bookmarks .items').click({ button: 'right', position: { x: 900, y: 12 } });
    await item(page, 'Add Folder…').click();
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await expect(marked(page)).toHaveText(['Work', 'Fun']);
  const fun = (await marked(page).nth(1).boundingBox())!;
  await marked(page).first().click();
  await expect(marked(page).first()).toHaveClass(/open/);
  await page.mouse.move(fun.x + 10, fun.y + 10);
  await expect(marked(page).first()).not.toHaveClass(/open/);
  await expect(marked(page).nth(1)).toHaveClass(/open/);
  await expect(listed(page)).toHaveText(['(Empty)']);
  await ff(page).getByRole('menu').click({ button: 'right' });
  await expect(item(page, 'Edit Folder…')).toBeVisible();
  await page.keyboard.press('Escape'); // only the menu on top
  await expect(listed(page)).toHaveText(['(Empty)']);
  await page.mouse.click(fun.x + 300, fun.y + 300);
  await expect(listed(page)).toHaveCount(0);
});

test('New Folder in the star’s tree makes a folder, and the next bookmark goes there too', async ({ page }) => {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await star(page).click();
  const location = editor(page).getByRole('combobox', { name: 'Location' });
  const tree = editor(page).getByRole('treeitem');
  await editor(page).getByRole('button', { name: 'Show all the bookmarks folders' }).click();
  await expect(tree).toHaveText(['Bookmarks Toolbar', 'Bookmarks Menu', 'Other Bookmarks']);
  await expect(tree.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(tree).toHaveText(['Bookmarks Toolbar', 'Bookmarks Menu', 'Mozilla Firefox', 'Other Bookmarks']);
  await page.keyboard.press('ArrowRight');
  await expect(location).toHaveText('Mozilla Firefox');
  await page.keyboard.press('ArrowLeft'); // to the folder it is in
  await page.keyboard.press('ArrowLeft'); // which closes
  await expect(tree).toHaveCount(3);
  await page.keyboard.press('ArrowUp');
  await expect(location).toHaveText('Bookmarks Toolbar');

  await editor(page).locator('.new').click();
  const naming = editor(page).getByRole('textbox', { name: 'Folder name' });
  await expect(naming).toBeFocused();
  await expect(naming).toHaveValue('New Folder');
  await page.keyboard.type('Read later');
  await page.keyboard.press('Enter'); // ends the name, and the panel stays
  await expect(tree.nth(1)).toBeFocused();
  await expect(location).toHaveText('Read later');
  await editor(page).locator('.new').click(); // a folder in that folder
  await page.keyboard.type('Lost');
  await page.keyboard.press('Escape'); // keeps the folder, but not the name
  await expect(tree).toHaveText(['Bookmarks Toolbar', 'Read later', 'New Folder', 'Bookmarks Menu', 'Other Bookmarks']);
  await tree.nth(1).click();
  await starButton(page, 'Save').click();

  await saveSite(page, 'two.test');
  await page.keyboard.press('Control+t');
  await expect(marked(page)).toHaveText(['Read later']);
  await marked(page).click();
  await expect(listed(page)).toHaveText(['New Folder', 'Page One', 'Page Two', 'Open All in Tabs']);
  await item(page, 'Page Two').click();
  await star(page).click();
  await location.click(); // the folders used last stand under Choose…
  await expect(listed(page)).toHaveText(['Bookmarks Toolbar', 'Bookmarks Menu', 'Other Bookmarks', 'Choose…', 'Read later']);
});

// Two pages and a New Tab, the first two in a group with this name
const group = (page: Page) => ff(page).locator('.strip [data-group]');
async function newGroup(page: Page, at: number, name: string) {
  await tabs(page).nth(at).click({ button: 'right' });
  const fresh = item(page, 'Add Tab to New Group');
  if (await fresh.count()) await fresh.click();
  else {
    await item(page, 'Add Tab to Group').hover();
    await item(page, 'New Group').click();
  }
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(panel(page)).toHaveCount(0);
}
async function threeTabs(page: Page) {
  await sites(page);
  await open(page);
  await visit(page, 'one.test');
  await expect(tabs(page).last()).toContainText('Page One');
  await page.keyboard.press('Control+t');
  await visit(page, 'two.test');
  await expect(tabs(page).last()).toContainText('Page Two');
  await page.keyboard.press('Control+t');
  await expect(tabs(page)).toHaveCount(3);
}
async function grouped(page: Page) {
  await threeTabs(page);
  await newGroup(page, 0, 'Work');
  await tabs(page).nth(1).click({ button: 'right' });
  await item(page, 'Add Tab to Group').hover();
  await item(page, 'Work').click();
}
const listing = (page: Page) => panel(page).locator('.view:not([inert]) .label');
const inGroup = (page: Page) => ff(page).locator('.tab.line');
const editGroup = async (page: Page, name: string) => {
  await group(page).click({ button: 'right' });
  await row(page, name).click();
};

test('a new tab group takes its name and colour while they are chosen, and Cancel takes it apart', async ({ page }) => {
  await threeTabs(page);
  await tabs(page).nth(1).click({ button: 'right' });
  await item(page, 'Add Tab to New Group').click();
  await expect(panel(page).getByRole('heading')).toHaveText('Create tab group');
  await expect(panel(page).getByRole('textbox', { name: 'Name' })).toBeFocused();
  await expect(tabs(page).nth(1)).toHaveClass(/selected/);
  const label = group(page).getByRole('button');
  await expect(label).toHaveCSS('background-color', 'rgb(69, 95, 231)'); // blue is the first colour
  expect((await label.boundingBox())!.width).toBe(32); // without a name it is a dot
  await page.keyboard.type('Work');
  await expect(label).toHaveText('Work');
  await panel(page).getByRole('radio', { name: 'Green' }).click();
  await expect(label).toHaveCSS('background-color', 'rgb(0, 136, 101)');
  await page.keyboard.press('ArrowRight'); // the next colour, gray
  await expect(label).toHaveCSS('background-color', 'rgb(81, 80, 84)');
  await row(page, 'Cancel').click();
  await expect(group(page)).toHaveCount(0);
  await expect(tabs(page)).toHaveCount(3);

  await newGroup(page, 1, 'Kept');
  await newGroup(page, 2, 'Other'); // a second group takes the next colour
  await expect(group(page).last().getByRole('button')).toHaveCSS('background-color', 'rgb(149, 64, 200)');
  await tabs(page).nth(1).click({ button: 'right' });
  await item(page, 'Remove from Group').click();
  await expect(group(page)).toHaveText(['Other']); // a group without tabs is gone
});

test('a folded group hides its tabs but the one in front, and its name lists them', async ({ page }) => {
  await grouped(page);
  await expect(inGroup(page)).toHaveText([/Page One/, /Page Two/]);
  const label = group(page).getByRole('button');
  await expect(label).toHaveAttribute('title', 'Work — Expanded');
  await tabs(page).nth(1).click();
  await label.click();
  const more = ff(page).getByRole('button', { name: '1 more tab' });
  await expect(more).toHaveText('+1');
  await expect.poll(async () => (await inGroup(page).first().boundingBox())!.width).toBe(0);
  await expect(ff(page)).toHaveAttribute('aria-label', /Page Two/);

  await page.keyboard.press('Control+Tab');
  await expect(ff(page).locator('.tab.selected')).toContainText('New Tab');
  await expect(more).toHaveCount(0);
  await page.keyboard.press('Control+Tab'); // no other tab is in sight
  await expect(ff(page).locator('.tab.selected')).toContainText('New Tab');

  await page.mouse.move(900, 600);
  await label.hover();
  const list = ff(page).locator('.card.list');
  await expect(list.getByRole('button')).toHaveText(['Page One', 'Page Two']);
  await list.getByRole('button', { name: 'Page One' }).click(); // the list stays while the pointer goes into it
  await expect(ff(page)).toHaveAttribute('aria-label', /Page One/);
  await expect(label).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(label).toHaveAttribute('aria-expanded', 'true');

  await tabs(page).first().click();
  await page.keyboard.press('Control+t'); // + makes a tab at the end, out of the group
  await expect(inGroup(page)).toHaveCount(2);
  await editGroup(page, 'New tab in group');
  await expect(inGroup(page)).toHaveText([/Page One/, /Page Two/, /New Tab/]);
});

test('a saved group waits in the lists of groups, and a deleted one in the closed tabs', async ({ page }) => {
  await grouped(page);
  await editGroup(page, 'Save and close group');
  await expect(ff(page).getByRole('alert')).toHaveText('Tab group saved');
  await expect(tabs(page)).toHaveText([/New Tab/]);
  await press(page, 'Search and manage tabs');
  await expect(listing(page)).toHaveText(['Search All Tabs', 'New Container Tab', 'Work', 'New Tab', 'View All Tabs']);
  await row(page, 'Work').click();
  await expect(inGroup(page)).toHaveText([/Page One/, /Page Two/]);
  await expect(tabs(page).first()).toContainText('New Tab'); // it opens at the end
  await expect(ff(page).locator('.tab.selected')).toContainText('Page One');

  await editGroup(page, 'Delete group');
  await expect(tabs(page)).toHaveCount(1);
  await press(page, 'Open application menu');
  await row(page, 'Tab groups').click();
  await expect(panel(page)).toContainText('Tidy up your tabs');
  await row(page, 'Back').click();
  await row(page, 'History').click();
  await row(page, 'Recently Closed Tabs').click();
  await row(page, 'Work').click();
  await expect(listing(page)).toHaveText(['Page One', 'Page Two', 'Reopen tab group']);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+t');
  await expect(tabs(page)).toHaveText([/Page One/, /Page Two/]); // the empty tab that was alone made room
  await expect(group(page)).toHaveText(['Work']);
});

test('the lists of tabs and groups show a group’s tabs under its name, and right-click deletes it', async ({ page }) => {
  await grouped(page);
  await press(page, 'Search and manage tabs');
  await expect(listing(page)).toHaveText(['Search All Tabs', 'New Container Tab', 'Work', 'Work', 'Page One', 'Page Two', 'New Tab', 'View All Tabs']);
  await row(page, 'Work').first().click({ button: 'right' });
  await expect(item(page, 'Move Group to This Window')).toBeDisabled();
  await item(page, 'Delete Group').click();
  await expect(tabs(page)).toHaveText([/New Tab/]);
  await page.keyboard.press('Escape');

  await press(page, 'Open application menu');
  await row(page, 'Tab groups').click();
  await row(page, 'Create a tab group').click();
  await expect(tabs(page)).toHaveCount(2);
  await expect(panel(page).getByRole('textbox', { name: 'Name' })).toBeFocused();
  await expect(ff(page).locator('.tab.selected')).toHaveCount(1);
  await expect(tabs(page).first()).toHaveClass(/selected/); // the new tab stays behind
});

test('a group moves to a new window, and a tab of the old window joins it from the menu', async ({ page }) => {
  await grouped(page);
  await editGroup(page, 'Move group to new window');
  const wins = page.locator('.window[data-app="firefox"]');
  await expect(wins).toHaveCount(2);
  const moved = wins.last();
  await expect(moved.getByRole('tab')).toHaveText([/Page One/, /Page Two/]);
  await expect(moved.locator('.strip [data-group]')).toHaveText('Work');
  await expect(tabs(page)).toHaveCount(1);
  await page.keyboard.press('Control+t');
  await expect(moved.getByRole('tab')).toHaveCount(3);
  await moved.getByRole('tab').last().click({ button: 'right' });
  await moved.getByRole('menuitem', { name: 'Add Tab to Group' }).hover();
  await moved.getByRole('menuitem', { name: 'Work' }).click();
  await expect(moved.locator('.tab.line')).toHaveCount(3);

  await moved.getByRole('button', { name: 'Close', exact: true }).click(); // the window behind it has the keyboard now
  await page.keyboard.press('Control+t');
  await expect(tabs(page)).toHaveCount(2);
});

/** Takes a tab or a group's name and moves it by these steps along the strip. */
async function along(page: Page, el: Locator, ...steps: number[]) {
  const r = (await el.boundingBox())!;
  const x = r.x + Math.min(50, r.width / 2);
  await page.mouse.move(x, r.y + 20);
  await page.mouse.down();
  for (const by of steps) await page.mouse.move(x + by, r.y + 20, { steps: 4 });
}

test('a tab held over another one makes a group of the two, and Escape takes it apart', async ({ page }) => {
  await threeTabs(page);
  await along(page, tabs(page).first(), 135);
  await expect(ff(page).locator('[data-aim]')).toContainText('Page Two');
  await expect(ff(page).locator('[data-aim] .tab-bg')).toHaveCSS('background-color', 'rgb(123, 178, 255)');
  await page.mouse.up();
  await expect(panel(page).getByRole('heading')).toHaveText('Create tab group');
  await expect(inGroup(page)).toHaveText([/Page One/, /Page Two/]);
  await page.keyboard.type('Pair');
  await expect(group(page)).toHaveText('Pair');
  await page.keyboard.press('Escape');
  await expect(group(page)).toHaveCount(0);
  await expect(tabs(page)).toHaveText([/Page One/, /Page Two/, /New Tab/]);

  await along(page, tabs(page).first(), 135, 300); // not held: it only goes past
  await page.mouse.up();
  await expect(tabs(page)).toHaveText([/Page Two/, /Page One/, /New Tab/]);
  await expect(group(page)).toHaveCount(0);
});

test('a tab dragged into a group joins it, and one dragged past its end leaves it', async ({ page }) => {
  await grouped(page);
  await along(page, tabs(page).last(), -112);
  await expect(tabs(page).last()).toHaveAttribute('data-join', 'yes'); // it shows the group's line
  await page.mouse.move(700, 90, { steps: 4 });
  await page.mouse.up();
  await expect(inGroup(page)).toHaveCount(3);
  await expect(inGroup(page).last()).not.toContainText('New Tab');

  await tabs(page).last().click({ button: 'right' });
  await item(page, 'Remove from Group').click();
  await expect(inGroup(page)).toHaveCount(2);
  const out = await inGroup(page).last().innerText();
  await along(page, inGroup(page).last(), 100, 215);
  await page.mouse.up();
  await expect(inGroup(page)).toHaveCount(1);
  await expect(tabs(page).last()).toContainText(out.trim());
});

test('a tab dropped on a folded group’s name goes into the group, which stays folded', async ({ page }) => {
  await grouped(page);
  await tabs(page).last().click();
  await group(page).getByRole('button').click();
  await expect.poll(async () => (await inGroup(page).first().boundingBox())!.width).toBe(0);
  await along(page, tabs(page).last(), -30);
  await expect(ff(page).locator('[data-aim]')).toHaveText('Work');
  await page.mouse.up();
  await expect(inGroup(page)).toHaveText([/Page One/, /Page Two/, /New Tab/]);
  await expect(group(page).getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  await expect(ff(page).getByRole('button', { name: '2 more tabs' })).toHaveText('+2');
});

test('a group is dragged by its name: it folds, goes past a tab or out of the window, and unfolds', async ({ page }) => {
  await grouped(page);
  const name = group(page).getByRole('button');
  await along(page, name, 20);
  await expect(name).toHaveAttribute('aria-expanded', 'false');
  await expect(ff(page).getByRole('tab').filter({ visible: true })).toHaveText([/New Tab/]);
  await page.mouse.move(700, 90, { steps: 6 });
  await page.mouse.up();
  await expect(tabs(page)).toHaveText([/New Tab/, /Page One/, /Page Two/]);
  await expect(name).toHaveAttribute('aria-expanded', 'true');
  await expect(inGroup(page)).toHaveCount(2);

  await along(page, name, 20);
  await page.mouse.move(900, 500, { steps: 6 });
  await page.mouse.up();
  const wins = page.locator('.window[data-app="firefox"]');
  await expect(wins).toHaveCount(2);
  await expect(wins.last().getByRole('tab')).toHaveText([/Page One/, /Page Two/]);
  await expect(wins.last().locator('.strip [data-group]')).toHaveText('Work');
  await expect(tabs(page)).toHaveText([/New Tab/]);
});

const pinned = (page: Page) => ff(page).locator('.tab.pinned');
/** Picks a row of a tab's menu. */
async function tabMenu(page: Page, tab: Locator, ...rows: string[]) {
  await tab.click({ button: 'right' });
  for (const name of rows.slice(0, -1)) await item(page, name).hover();
  await item(page, rows.at(-1)!).click();
}

test('Pin Tab makes a tab an icon before the others, and Unpin Tab the first of the others', async ({ page }) => {
  await threeTabs(page);
  await tabMenu(page, tabs(page).nth(1), 'Pin Tab');
  await expect(tabs(page)).toHaveText([/Page Two/, /Page One/, /New Tab/]);
  await expect(pinned(page)).toHaveText([/Page Two/]);
  expect((await pinned(page).boundingBox())!.width).toBe(36);
  await expect(pinned(page).getByRole('button')).toBeHidden(); // no close button
  await tabMenu(page, tabs(page).last(), 'Pin Tab');
  await expect(pinned(page)).toHaveText([/Page Two/, /New Tab/]);

  await press(page, 'Search and manage tabs');
  await expect(panel(page).getByRole('button', { name: /^Close / })).toHaveCount(1); // only the tab that is not pinned
  await page.keyboard.press('Escape');

  await tabMenu(page, tabs(page).first(), 'New Tab to Right'); // never between two pinned tabs
  await expect(tabs(page)).toHaveText([/Page Two/, /New Tab/, /New Tab/, /Page One/]);
  await page.keyboard.press('Alt+2');
  await expect(pinned(page).last()).toHaveClass(/selected/); // the keys count the pinned tabs first
  await tabs(page).nth(2).click();
  await page.keyboard.press('Control+w');
  await expect(tabs(page)).toHaveCount(3);

  await tabMenu(page, tabs(page).first(), 'Unpin Tab');
  await expect(tabs(page)).toHaveText([/New Tab/, /Page Two/, /Page One/]);
  await expect(pinned(page)).toHaveText([/New Tab/]);
});

test('Ctrl+W and the close rows leave a pinned tab open, and a closed one comes back pinned', async ({ page }) => {
  await threeTabs(page);
  await tabMenu(page, tabs(page).first(), 'Pin Tab');
  await pinned(page).click();
  await page.keyboard.press('Control+w'); // it only goes to the first other tab
  await expect(tabs(page)).toHaveCount(3);
  await expect(ff(page).locator('.tab.selected')).toContainText('Page Two');

  await tabMenu(page, pinned(page), 'New Tab to Right');
  await expect(tabs(page)).toHaveText([/Page One/, /New Tab/, /Page Two/, /New Tab/]);
  await expect(pinned(page)).toHaveCount(1);
  await tabMenu(page, pinned(page), 'Duplicate Tab');
  await expect(tabs(page).last()).toContainText('Page One');
  await expect(pinned(page)).toHaveCount(1);

  await tabMenu(page, tabs(page).nth(2), 'Close Multiple Tabs', 'Close Other Tabs');
  await expect(tabs(page)).toHaveText([/Page One/, /Page Two/]);
  await tabs(page).last().click({ button: 'right' });
  await expect(item(page, 'Close Multiple Tabs')).toBeDisabled(); // nothing but a pinned tab is left
  await page.keyboard.press('Escape');

  await pinned(page).click({ button: 'middle' });
  await expect(tabs(page)).toHaveText([/Page Two/]);
  await page.keyboard.press('Control+Shift+t');
  await expect(tabs(page)).toHaveText([/Page One/, /Page Two/]);
  await expect(pinned(page)).toHaveText([/Page One/]);
});

test('a tab held at the start of the strip opens a box, and a drop in it pins the tab', async ({ page }) => {
  await threeTabs(page);
  const dock = ff(page).locator('.pin-dock');
  const next = (await tabs(page).nth(2).boundingBox())!.x;
  await along(page, tabs(page).nth(1), -225);
  await expect(dock).toHaveCSS('outline-style', 'solid');
  await expect.poll(async () => Math.round((await tabs(page).nth(2).boundingBox())!.x - next)).toBe(79); // the others make room
  const { x, y } = (await dock.boundingBox())!;
  await page.mouse.move(x + 300, y + 14, { steps: 4 });
  await expect(dock).toHaveCSS('outline-style', 'dashed'); // a drop here pins nothing
  await page.mouse.move(x + 40, y + 14, { steps: 4 });
  await expect(dock).toHaveCSS('outline-style', 'solid');
  await page.mouse.up();
  await expect(dock).toHaveCount(0);
  await expect(pinned(page)).toHaveText([/Page Two/]);
  await expect(tabs(page)).toHaveText([/Page Two/, /Page One/, /New Tab/]);
});

test('pinned tabs swap places, one dragged out is unpinned, and a tab dropped on them is pinned', async ({ page }) => {
  await threeTabs(page);
  await tabMenu(page, tabs(page).first(), 'Pin Tab');
  await tabMenu(page, tabs(page).nth(1), 'Pin Tab');
  await along(page, tabs(page).first(), 33);
  await page.mouse.up();
  await expect(pinned(page)).toHaveText([/Page Two/, /Page One/]);

  await along(page, tabs(page).first(), 200);
  await page.mouse.up();
  await expect(tabs(page)).toHaveText([/Page One/, /Page Two/, /New Tab/]);
  await expect(pinned(page)).toHaveText([/Page One/]);

  const pin = (await pinned(page).boundingBox())!;
  await along(page, tabs(page).last(), 5);
  await page.mouse.move(pin.x + 18, pin.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(pinned(page)).toHaveText([/Page One/, /New Tab/]);
  await expect(tabs(page).last()).toContainText('Page Two');
});

test('a pinned tab is not pinned any more in a new group or a new window', async ({ page }) => {
  await threeTabs(page);
  await tabMenu(page, tabs(page).first(), 'Pin Tab');
  await tabMenu(page, pinned(page), 'Add Tab to New Group');
  await expect(pinned(page)).toHaveCount(0);
  await expect(inGroup(page)).toHaveText([/Page One/]);
  await page.keyboard.press('Escape');
  await tabMenu(page, tabs(page).first(), 'Pin Tab');
  await tabMenu(page, pinned(page), 'Move Tab', 'Move to New Window');
  const wins = page.locator('.window[data-app="firefox"]');
  await expect(wins).toHaveCount(2);
  await expect(wins.last().getByRole('tab')).toHaveText([/Page One/]);
  await expect(page.locator('.tab.pinned')).toHaveCount(0);
});
