import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const button = (page: Page) => page.locator('[data-panel-button="keyboard"]');
const short = (page: Page) => button(page).locator('.now');
const menu = (page: Page, name: string) => page.getByRole('menu', { name });
const entries = (page: Page) => page.locator('.switcher-popup .item-box');
const selected = (page: Page) => page.locator('.switcher-popup [aria-selected="true"] .item-label');
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([a, b]) => (window as unknown as Hooks).ubuntu.launch(a as string, b), [app, args]);

async function session(page: Page, prefs: object) {
  await page.addInitScript((p) => localStorage.getItem('ubuntu.prefs.v1') ?? localStorage.setItem('ubuntu.prefs.v1', JSON.stringify(p)), prefs);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

test('A second layout brings a button; its menu switches, and the layout in use stays when the list changes', async ({ page }) => {
  await session(page, {});
  await launch(page, 'settings', { page: 'keyboard' });
  const settings = page.locator('.window[data-app="settings"]');
  await expect(settings).toContainText('Input Sources');
  await expect(button(page)).toHaveCount(0);
  await settings.locator('button.adw-row', { hasText: 'Add Input Source' }).click();
  await settings.getByRole('button', { name: 'English (United Kingdom)' }).click();
  await settings.getByRole('button', { name: 'English (UK)', exact: true }).dblclick();
  await expect(short(page)).toHaveText('en₁');
  await settings.getByRole('button', { name: 'View More' }).last().click();
  await page.getByRole('menuitem', { name: 'Move Up' }).click();
  await expect(short(page)).toHaveText('en₂'); // still English (US), now the second

  await button(page).click();
  await expect(menu(page, 'Keyboard').getByRole('menuitem')).toHaveText([/English \(UK\)\s*en₁/, /English \(US\)\s*en₂/, 'Show Keyboard Layout', 'Keyboard Settings']);
  await button(page).click();
  await expect(menu(page, 'Keyboard')).toHaveCount(0);
  await button(page).click();
  await menu(page, 'Keyboard').getByRole('menuitem', { name: 'English (UK)' }).click();
  await expect(short(page)).toHaveText('en₁');
  await settings.getByRole('button', { name: 'View More' }).first().click();
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  await expect(button(page)).toHaveCount(0);
});

test('Super+Space lists the last used first; a quick one shows no list, and neither does one in a menu', async ({ page }) => {
  await session(page, { sources: 'us,de,fr' });
  await expect(short(page)).toHaveText('en');
  await page.keyboard.press('Meta+Space');
  await expect(short(page)).toHaveText('de');
  await expect(entries(page)).toHaveCount(0);
  await page.keyboard.down('Meta');
  await page.keyboard.press('Space');
  await expect(entries(page)).toHaveText([/de\s*German/, /en\s*English \(US\)/, /fr\s*French/]);
  await expect(selected(page)).toHaveText('English (US)');
  await page.keyboard.press('Space');
  await expect(selected(page)).toHaveText('French');
  await page.keyboard.press('Shift+Space');
  await page.keyboard.press('Shift+Space');
  await expect(selected(page)).toHaveText('German');
  await page.mouse.wheel(0, 100);
  await expect(selected(page)).toHaveText('English (US)');
  await page.mouse.click(300, 700); // outside: nothing changes
  await expect(entries(page)).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect(entries(page)).toHaveCount(3);
  await page.keyboard.press('Tab'); // Super+Tab belongs to another list
  await expect(entries(page)).toHaveCount(0);
  await page.keyboard.up('Meta');
  await expect(short(page)).toHaveText('de');

  await button(page).click();
  await page.keyboard.press('Meta+Space');
  await expect(menu(page, 'Keyboard')).toBeVisible();
  await expect(short(page)).toHaveText('fr');
  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(short(page)).toHaveText('fr');
});

test('Each window keeps its own layout when Settings says so', async ({ page }) => {
  await session(page, { sources: 'us,de', sourcePerWindow: true });
  await expect(short(page)).toHaveText('en');
  const first = await launch(page, 'test-window');
  await page.keyboard.press('Meta+Space');
  await expect(short(page)).toHaveText('de');
  await launch(page, 'test-utility');
  await expect(short(page)).toHaveText('en');
  await page.keyboard.press('Alt+Tab');
  await expect(page.locator('.window:not(.backdrop)')).toHaveAttribute('data-win', first);
  await expect(short(page)).toHaveText('de');
});

test('An open top bar menu follows the pointer to the next button, and Esc closes it there', async ({ page }) => {
  await session(page, { sources: 'us,de' });
  const quick = page.locator('.quick-settings');
  const date = page.locator('.date-menu');
  await expect(button(page)).toBeVisible();
  await page.locator('[data-panel-button="quick-settings"]').hover();
  await expect(quick).toHaveCount(0); // nothing is open yet
  await page.locator('[data-panel-button="date-menu"]').click();
  await expect(date).toBeVisible();
  await page.locator('[data-panel-button="quick-settings"]').hover();
  await expect(quick).toBeVisible();
  await expect(date).toHaveCount(0);
  await button(page).hover();
  await expect(menu(page, 'Keyboard')).toBeVisible();
  await expect(quick).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(quick).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(quick).toHaveCount(0);
});

test('A switcher shortcut picks when its own modifier goes up, and 1.5 seconds later without one', async ({ page }) => {
  await page.clock.install();
  await session(page, { sources: 'us,de', keys: { 'switch-input-source': 'C KeyJ, F7' } });
  await expect(short(page)).toHaveText('en');
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyJ');
  await expect(entries(page)).toHaveCount(2);
  await page.keyboard.up('Control');
  await expect(entries(page)).toHaveCount(0);
  await expect(short(page)).toHaveText('de');
  await page.clock.pauseAt(Date.now() + 5000);
  await page.keyboard.press('F7');
  await page.clock.runFor(1400);
  await expect(entries(page)).toHaveCount(2);
  await page.clock.runFor(200);
  await expect(entries(page)).toHaveCount(0);
  await expect(short(page)).toHaveText('en');
});
