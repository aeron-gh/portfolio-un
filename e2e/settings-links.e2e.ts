import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; close: (id: string) => void } };
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([app, args]) => (window as unknown as Hooks).ubuntu.launch(app as string, args), [app, args]);
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
const files = (page: Page) => page.locator('.window[data-app="files"]');
/** The title of the page on top. The keyboard has to be in the window, too. */
async function shows(page: Page, title: string) {
  await expect(settings(page).locator('.panel:not([inert]) .headerbar .title')).toHaveText(title);
  await expect(settings(page).locator(':focus')).toHaveCount(1);
}

async function session(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.desktop-icon').first()).toBeVisible();
}

test('the desktop menu opens Appearance, Ubuntu Desktop, Displays, and the Desktop folder in Files', async ({ page }) => {
  await session(page);
  for (const [item, title] of [['Change Background…', 'Appearance'], ['Desktop Icons Settings', 'Ubuntu Desktop'], ['Display Settings', 'Displays']]) {
    await page.mouse.click(110, 700, { button: 'right' });
    await page.getByRole('menuitem', { name: item }).click();
    await shows(page, title);
  }
  await expect(settings(page)).toHaveCount(1); // one window for all of them
  await page.mouse.click(110, 700, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Show Desktop in Files' }).click();
  await expect(files(page).getByRole('option', { name: 'README.md' })).toBeVisible();
});

test('a link into a Settings window behind another one marks the new page in the list', async ({ page }) => {
  await session(page);
  await launch(page, 'settings', { page: 'wifi' });
  const row = (name: string) => settings(page).locator('.main .row').filter({ hasText: name });
  await expect(row('Wi-Fi')).toBeFocused();
  await launch(page, 'text-editor');
  await expect(row('Wi-Fi')).not.toBeFocused();
  await launch(page, 'settings', { page: 'background' });
  await expect(row('Appearance')).toBeFocused();
  await expect(row('Appearance')).toHaveClass(/selected/);
});

test('Quick Settings: the gear, the battery and the last row of a menu open Settings', async ({ page }) => {
  await session(page);
  const qs = page.getByRole('dialog', { name: 'System' });
  const open = () => page.locator('.panel .status').click();
  const opened = async (id: string) => {
    await expect(settings(page).locator(`[data-page="${id}"]`)).toBeVisible();
    await expect(settings(page).locator(':focus')).toHaveCount(1);
  };
  await open();
  await qs.locator('.battery').click();
  await opened('power');
  for (const [arrow, row, id] of [['Open Wi–Fi menu', 'All Networks', 'wifi'], ['Open Bluetooth menu', 'Bluetooth Settings', 'bluetooth'], ['Open power profiles menu', 'Power Settings', 'power']]) {
    await open();
    await qs.getByRole('button', { name: arrow }).click();
    await qs.getByRole('menuitem', { name: row }).click();
    await expect(qs).toHaveCount(0);
    await opened(id);
  }
  await launch(page, 'files');
  await open();
  await qs.getByRole('button', { name: 'Settings', exact: true }).click();
  await opened('power'); // no page is asked for: the window comes to the front as it was
});

test('Files opens File History & Trash and Search Locations, each on top of its own page', async ({ page }) => {
  await session(page);
  const id = await launch(page, 'files');
  await files(page).getByRole('option', { name: 'Trash', exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Trash Settings…' }).click();
  await shows(page, 'File History & Trash');
  await settings(page).getByRole('button', { name: 'Back' }).last().click();
  await shows(page, 'Privacy & Security');
  await page.evaluate((id) => (window as unknown as Hooks).ubuntu.close(id), id);
  await launch(page, 'files');
  await files(page).getByRole('button', { name: 'Search Everywhere' }).click();
  await files(page).getByRole('button', { name: 'Search Settings' }).click();
  await shows(page, 'Search Locations');
});

test('Files: the bar over a full Trash empties it, and leads to Settings once that happens by itself', async ({ page }) => {
  await session(page);
  await launch(page, 'files', { path: '/home/ubuntu/Documents' });
  await files(page).getByRole('option', { name: 'about.md' }).click();
  await page.keyboard.press('Delete');
  const bar = files(page).locator('.banner');
  await expect(bar).toHaveCount(0);
  await files(page).getByRole('option', { name: 'Trash', exact: true }).click();
  await bar.getByRole('button', { name: 'Empty Trash…' }).click();
  await page.getByRole('alertdialog', { name: 'Empty Trash?' }).getByRole('button', { name: 'Empty Trash' }).click();
  await expect(bar).toHaveCount(0);
  await files(page).getByRole('option', { name: 'Trash', exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Trash Settings…' }).click();
  await settings(page).getByRole('switch', { name: 'Automatically Empty Trash' }).click();
  await expect(bar).toContainText('Files in the trash are permanently deleted after 30 days');
  await bar.getByRole('button', { name: 'Trash Settings' }).dispatchEvent('click');
  await shows(page, 'File History & Trash');
});
