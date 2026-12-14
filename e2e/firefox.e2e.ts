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
const address = (page: Page) => ff(page).getByRole('textbox', { name: 'Search or enter address' });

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
  // browser-init.js asks for 1280 × 1040, then fits the window to the 1080px screen under the top bar
  await expect.poll(async () => (await ff(page).boundingBox())?.width).toBe(1280);
  expect((await ff(page).boundingBox())?.height).toBe(943);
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
