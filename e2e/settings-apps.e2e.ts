import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; logout: () => void; windows: () => { app: string; title: string }[] } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const row = (page: Page, name: string) => top(page).getByRole('button', { name, exact: true });
const toggle = (page: Page, name: string) => top(page).getByRole('switch', { name, exact: true });
const auth = (page: Page) => page.getByRole('dialog', { name: 'Authentication Required' });
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([a, b]) => void (window as unknown as Hooks).ubuntu.launch(a as string, b), [app, args]);
const windows = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows().map((w) => w.app));
const heading = (page: Page, name: string) => expect(top(page).locator('.headerbar')).toContainText(name);

async function logIn(page: Page) {
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
async function open(page: Page, app?: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await logIn(page);
  await launch(page, 'settings', { page: 'applications' });
  await expect(top(page).getByRole('searchbox', { name: 'Search apps' })).toBeVisible();
  if (!app) return;
  await row(page, app).click();
  await heading(page, app);
}

test('Apps: the search starts with the second letter, Enter opens the first app and Escape empties the field', async ({ page }) => {
  await open(page);
  const search = top(page).getByRole('searchbox', { name: 'Search apps' });
  const apps = top(page).locator('.adw-row:has(img)');
  await expect(apps).toHaveCount(8);
  await search.click();
  await page.keyboard.type('v');
  await expect(apps).toHaveCount(8);
  await page.keyboard.type('iew');
  await expect(apps).toHaveText(['Document Viewer', 'Image Viewer']);
  await page.keyboard.type('zz');
  await expect(top(page)).toContainText('No Results Found');
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await expect(apps).toHaveCount(8);
  await page.keyboard.type('term');
  await page.keyboard.press('Enter');
  await heading(page, 'Terminal');
  await expect(top(page)).toContainText('App is not sandboxed');
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
});

test('An app page: Search and Notifications are the switches of those two pages', async ({ page }) => {
  await open(page, 'Files');
  await toggle(page, 'Search').click();
  await toggle(page, 'Notifications').click();
  await launch(page, 'settings', { page: 'search' });
  await expect(top(page).locator('[data-provider="files"]').getByRole('switch')).not.toBeChecked();
  await launch(page, 'settings', { page: 'notifications' });
  await expect(top(page).getByRole('button', { name: /^Files/ })).toContainText('Off');
});

test('A permission of a snap waits for the password, and Cancel leaves it', async ({ page }) => {
  await open(page, 'Firefox');
  const camera = toggle(page, 'Use your camera');
  await expect(camera).toBeChecked();
  await camera.click();
  await expect(auth(page)).toContainText('Authentication is required to connect or disconnect interfaces');
  await expect(camera).toBeChecked();
  await auth(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(auth(page)).toHaveCount(0);
  await expect(camera).toBeChecked();
  await camera.click();
  await auth(page).getByRole('textbox', { name: 'Password' }).fill('anything');
  await page.keyboard.press('Enter');
  await expect(camera).not.toBeChecked();
  await toggle(page, 'Play and record sound').click();
  await expect(toggle(page, 'Play and record sound')).toBeChecked();
});

test('Autostart opens the app at the next login, and a snap needs Run in Background for it', async ({ page }) => {
  await open(page, 'Firefox');
  await toggle(page, 'Run in Background').click();
  await expect(toggle(page, 'Autostart')).toBeDisabled();
  await page.keyboard.press('Escape');
  await row(page, 'Text Editor').click();
  await toggle(page, 'Autostart').click();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.logout());
  await expect(page.locator('.session')).toHaveCount(0);
  await logIn(page);
  await expect.poll(() => windows(page)).toEqual(['text-editor']);
});

test('Files & Links: Undo brings back every removed type, and Reset is there after one is gone', async ({ page }) => {
  await open(page, 'Firefox');
  await top(page).getByRole('button', { name: /^Files & Links/ }).click();
  const bins = top(page).getByRole('button', { name: 'Remove File Type' });
  const reset = row(page, 'Reset');
  await expect(bins).toHaveCount(20);
  await expect(reset).toBeDisabled();
  await bins.first().click();
  await expect(top(page)).toContainText('Type removed');
  await bins.first().click();
  await expect(top(page)).toContainText('2 types removed');
  await expect(bins).toHaveCount(18);
  await top(page).getByRole('button', { name: 'Undo' }).click();
  await expect(bins).toHaveCount(20);
  await expect(reset).toBeDisabled();
  await top(page).getByRole('button', { name: 'Remove Link Type' }).first().click();
  await expect(top(page).getByRole('button', { name: 'Remove Link Type' })).toHaveCount(3);
  await reset.click();
  await expect(top(page).getByRole('button', { name: 'Remove Link Type' })).toHaveCount(4);
});

test('Photos: with Firefox chosen, a picture opens as a page that names its size', async ({ page }) => {
  await open(page);
  await top(page).getByRole('button', { name: /^Default Apps/ }).click();
  await top(page).getByRole('button', { name: /^Photos/ }).first().click();
  await page.getByRole('option', { name: 'Firefox' }).click();
  await launch(page, 'files', { path: '/home/ubuntu/Pictures' });
  await page.locator('.window[data-app="files"] [data-path$="/abhishek.avif"]').first().dblclick();
  const firefox = page.locator('.window[data-app="firefox"]');
  await expect(firefox.getByRole('tab').first()).toContainText(/abhishek\.avif \(AVIF Image, \d+\s×\s\d+ pixels\)/);
  const picture = firefox.frameLocator('iframe').locator('img');
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(await windows(page)).not.toContain('image-viewer');
});

test('Removable media: each kind keeps its action, and Media Autostart turns them all off', async ({ page }) => {
  await open(page);
  await top(page).getByRole('button', { name: /^Default Apps/ }).click();
  const cd = top(page).getByRole('button', { name: 'CD Audio' });
  await expect(top(page).getByRole('button', { name: 'Software' })).toContainText('Run Software');
  await cd.click();
  await page.getByRole('menuitem', { name: 'Open folder' }).click();
  await expect(cd).toContainText('Open folder');
  await top(page).getByRole('button', { name: 'Other Media Types' }).click();
  const dialog = settings(page).getByRole('dialog', { name: 'Other Media Types' });
  await dialog.getByRole('button', { name: 'Action' }).click();
  await page.getByRole('menuitem', { name: 'Do nothing' }).click();
  await dialog.getByRole('button', { name: 'Type' }).click();
  await page.getByRole('menuitem', { name: 'Video CD', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Action' })).toContainText('Ask what to do');
  await dialog.getByRole('button', { name: 'Type' }).click();
  await page.getByRole('menuitem', { name: 'Audio DVD' }).click();
  await expect(dialog.getByRole('button', { name: 'Action' })).toContainText('Do nothing');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await toggle(page, 'Media Autostart').click();
  await expect(cd).toBeDisabled();
  await expect(top(page).getByRole('button', { name: 'Other Media Types' })).toBeDisabled();
});
