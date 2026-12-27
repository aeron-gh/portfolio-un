import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; read: (path: string) => string | null } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const media = (page: Page) => settings(page).locator('.panel:not([inert]) button.adw-row').filter({ hasText: 'Media Sharing' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Media Sharing' });
const show = (page: Page, id: string) => page.evaluate((id) => (window as unknown as Hooks).ubuntu.launch('settings', { page: id }), id);
const saved = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem('ubuntu.prefs.v1') ?? '{}')[key], key);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await show(page, 'sharing');
});

test('Sharing: the window has two switches for the network in use, and they are one', async ({ page }) => {
  await expect(media(page)).toContainText('Off');
  await media(page).click();
  const main = dialog(page).getByRole('switch', { name: 'Media Sharing' });
  const home = dialog(page).getByRole('switch', { name: 'Home' });
  await home.click();
  await expect(main).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(media(page)).toContainText('Active');

  await page.keyboard.press('Enter'); // the row has the focus again
  await expect(dialog(page).locator('.adw-row').first()).toBeFocused();
  await page.keyboard.press('Space');
  await expect(home).not.toBeChecked();
});

test('Sharing: a network the computer is not on stays in the list until it is removed', async ({ page }) => {
  await media(page).click();
  await dialog(page).getByRole('switch', { name: 'Home' }).click();
  await page.keyboard.press('Escape');
  await show(page, 'wifi');
  await settings(page).getByRole('switch', { name: 'Wi-Fi' }).first().click();
  await show(page, 'sharing');
  await expect(media(page)).toContainText('Enabled');

  await media(page).click();
  await expect(dialog(page).getByRole('switch', { name: 'Home' })).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(dialog(page).getByText('No networks selected for sharing')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(media(page)).toContainText('Off');
});

test('Sharing: the folders are saved when the window closes, and open in Files', async ({ page }) => {
  await media(page).click();
  const rows = dialog(page).locator('.adw-row:has([aria-label="Remove Folder"]) .titles');
  await expect(rows).toHaveText(['Music', 'Videos', 'Pictures']);
  await dialog(page).getByRole('button', { name: 'Remove Folder' }).nth(1).click();
  await expect(rows).toHaveText(['Music', 'Pictures']);
  await dialog(page).getByRole('button', { name: 'Add Folder' }).click();
  const chooser = page.getByRole('dialog', { name: 'Choose a Folder' });
  await chooser.getByRole('listbox', { name: 'Places' }).getByRole('option', { name: 'Home' }).click();
  await chooser.locator('[data-path="/home/ubuntu/Documents"]').click();
  await chooser.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(rows).toHaveText(['Music', 'Pictures', 'Documents']);
  expect(await saved(page, 'mediaFolders')).toBeUndefined();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  expect(await saved(page, 'mediaFolders')).toBe('/home/ubuntu/Music\n/home/ubuntu/Pictures\n/home/ubuntu/Documents');

  await media(page).click();
  await expect(rows).toHaveText(['Music', 'Pictures', 'Documents']);
  await dialog(page).getByRole('button', { name: 'Open Folder' }).nth(1).click();
  await expect(page.locator('.window[data-app="files"]')).toContainText('Pictures');
});
