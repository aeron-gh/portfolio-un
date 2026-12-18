import { expect, test, type Page } from '@playwright/test';

// The Worker's page check, answered by host here, so no test reaches the network.
type Answer = { url: string; frame?: boolean; title?: string; error?: string };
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
  await expect(tabs).toHaveCount(2);
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Problem loading page');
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
  await item(page, 'Paste and Go').click();
  await expect(ff(page).locator('.tab.selected .label')).toHaveText('Page One');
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
