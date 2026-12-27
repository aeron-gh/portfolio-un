import { expect, test, type Page } from '@playwright/test';

type W = { id: string; app: string; workspace: number };
type Hooks = { ubuntu: { launch: (app: string) => Promise<string>; windows: () => W[]; overview: () => { mode: string; query: string } } };

async function session(page: Page, testApps = true) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/desktop/${testApps ? '?test-apps' : ''}`);
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
const launch = (page: Page, app = 'test-window') => page.evaluate((a) => (window as unknown as Hooks).ubuntu.launch(a), app);
const wins = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows());
const state = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.overview());
const activities = (page: Page) => page.getByRole('button', { name: 'Activities' });

/** Holds the Overview's code at the network until release(), as on a slow connection. */
async function holdOverview(page: Page): Promise<() => void> {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(/\/_astro\/Overview\.[\w-]+\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

test('the workspace pill opens the overview with the mouse', async ({ page }) => {
  await session(page, false);
  await activities(page).click();
  await expect(page.locator('.ov-back')).toBeVisible();
  await expect(page.locator('input.search-entry')).not.toBeFocused(); // GNOME focuses it once you type
  await expect(activities(page)).toHaveAttribute('aria-pressed', 'true');
  expect((await page.locator('.search').boundingBox())!.width).toBe(370); // 24em plus 9px padding each side
  await page.keyboard.type('te');
  await expect(page.locator('input.search-entry')).toBeFocused();
  await expect(page.locator('input.search-entry')).toHaveValue('te');
  await page.keyboard.press('Escape'); // clears the search first
  await page.keyboard.press('Escape');
  await expect(page.locator('.ov-back')).toHaveCount(0);
});

test('the window picker shows live windows; clicking one focuses it and leaves', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await launch(page, 'test-utility');
  await activities(page).click();
  await expect(page.locator('.preview')).toHaveCount(2);
  const slot = (await page.locator(`.preview[data-preview="${a}"]`).boundingBox())!;
  const win = (await page.locator(`.window[data-win="${a}"]`).boundingBox())!;
  expect(Math.abs(slot.x - win.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(slot.width - win.width)).toBeLessThanOrEqual(2);
  await page.locator(`.preview[data-preview="${a}"]`).click();
  await expect(page.locator('.ov-back')).toHaveCount(0);
  await expect(page.locator(`.window[data-win="${a}"]`)).not.toHaveClass(/backdrop/);
});

test('a preview\'s close button closes the window', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await activities(page).click();
  await page.locator(`.preview[data-preview="${a}"]`).hover();
  await page.locator(`.preview[data-preview="${a}"]`).getByRole('button', { name: 'Close' }).click();
  await expect.poll(async () => (await wins(page)).length).toBe(0);
});

test('Esc clears the search first, then closes the overview', async ({ page }) => {
  await session(page, false);
  await activities(page).click();
  await page.keyboard.type('xyz');
  await expect(page.locator('.search-results section')).toHaveCount(1); // nothing here has it, so only the web is left
  await expect(page.locator('.search-results')).toContainText('Search "xyz" on the web');
  await page.keyboard.press('Escape');
  await expect(page.locator('input.search-entry')).toHaveValue('');
  await expect(page.locator('.ov-back')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ov-back')).toHaveCount(0);
});

test('typing finds an app and Enter launches it', async ({ page }) => {
  await session(page);
  await activities(page).click();
  await page.keyboard.type('test w');
  await expect(page.locator('.grid-results .overview-tile')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await wins(page)).map((w) => w.app)).toEqual(['test-window']);
  await expect(page.locator('.ov-back')).toHaveCount(0);
});

test('a visitor\'s search finds a page of Settings and opens it', async ({ page }) => {
  await session(page, false);
  await activities(page).click();
  await page.keyboard.type('appearance');
  await page.locator('.search-section-content[aria-label="Settings"]').getByRole('button', { name: /^Appearance/ }).click();
  await expect(page.locator('.window[data-app="settings"] [data-page="background"]')).toBeVisible();
});

test('Files answers a search, under its own icon; a result opens with its default app', async ({ page }) => {
  await session(page, false);
  await activities(page).click();
  await page.keyboard.type('readme');
  const section = page.locator('.search-section-content[aria-label="Files"]');
  await expect(section).toContainText('README.md');
  await expect(section).toContainText('/home/ubuntu/Desktop');
  await expect(section.locator('.provider img')).toHaveAttribute('src', /org\.gnome\.Nautilus/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'README.md (~/Desktop) - Text Editor' })).toBeVisible();
  await expect(page.locator('input.search-entry')).toHaveCount(0);
});

test('clicking a folder in the results opens it in Files', async ({ page }) => {
  await session(page, false);
  await activities(page).click();
  await page.keyboard.type('Wallpapers');
  await page.locator('.search-section-content[aria-label="Files"]').getByRole('button', { name: /Wallpapers/ }).click();
  await expect(page.getByRole('dialog', { name: 'Wallpapers' })).toBeVisible();
});

test('with the providers on, files and settings answer', async ({ page }) => {
  await session(page);
  await activities(page).click();
  await page.keyboard.type('readme');
  await expect(page.locator('.search-section-content[aria-label="Files"]')).toContainText('README.md');
  await page.locator('input.search-entry').fill('wallpaper');
  const row = page.locator('.search-section-content[aria-label="Settings"]').getByRole('button', { name: /^Appearance/ });
  await expect(row).toContainText('Change your background image or the UI colors');
  await row.click();
  await expect(page.locator('.window[data-app="settings"] [data-page="background"]')).toBeVisible();
  await expect(page.locator('.ov-back')).toHaveCount(0);
  // Enter opens the first page found, in the window that is open.
  await activities(page).click();
  await page.keyboard.type('power saving');
  await expect(page.locator('.search-section-content[aria-label="Settings"]')).toContainText('Power');
  await page.keyboard.press('Enter');
  await expect(page.locator('.window[data-app="settings"] [data-page="power"]')).toBeVisible();
  await expect(page.locator('.window[data-app="settings"]')).toHaveCount(1);
});

test('keys typed while the Overview is still loading go into the search', async ({ page }) => {
  const release = await holdOverview(page);
  await session(page);
  await activities(page).click();
  await page.keyboard.type('test w');
  await expect.poll(() => state(page)).toMatchObject({ mode: 'windows', query: 'test w' });
  release();
  await expect(page.locator('input.search-entry')).toHaveValue('test w');
  await expect(page.locator('input.search-entry')).toBeFocused(); // typing had started, so Enter reaches the entry
  await page.keyboard.type('i'); // the caret is at the end, as if the visitor had typed into the entry all along
  await expect(page.locator('input.search-entry')).toHaveValue('test wi');
  await expect(page.locator('.grid-results .overview-tile')).toHaveCount(1);
});

test('Esc while the Overview is still loading clears the search, then closes the Overview', async ({ page }) => {
  const release = await holdOverview(page);
  await session(page, false);
  await activities(page).click();
  await page.keyboard.type('ab');
  await page.keyboard.press('Escape');
  await expect.poll(() => state(page)).toMatchObject({ mode: 'windows', query: '' });
  await page.keyboard.press('Escape');
  await expect.poll(() => state(page)).toMatchObject({ mode: 'hidden' });
  release();
  await expect(page.locator('.ov-back')).toHaveCount(0);
});

test('dropping a window on the next workspace moves it; thumbnails show with three workspaces', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await launch(page);
  await activities(page).click();
  await page.locator(`.preview[data-preview="${a}"]`).dragTo(page.locator('.ws-card.sliver.next'), { targetPosition: { x: 8, y: 100 } });
  await expect.poll(async () => (await wins(page)).find((w) => w.id === a)?.workspace).toBe(1);
  await expect(page.locator('.ws-thumbs .ws-thumb')).toHaveCount(3);
  await expect(page.locator('.ws .dot')).toHaveCount(3);
});

test('the app grid shows apps and folders; a folder opens and Esc closes it first', async ({ page }) => {
  await session(page);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await expect(page.locator('.app-grid .overview-tile')).toHaveCount(5); // pinned apps stay out of the grid
  await page.locator('.overview-tile[data-tile="Utilities"]').click();
  const folder = page.getByRole('dialog', { name: 'Utilities' });
  await expect(folder).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(folder).toHaveCount(0);
  await expect(page.locator('.app-grid')).toBeVisible();
  await page.locator('.overview-tile[data-tile="Utilities"]').click();
  await folder.getByRole('button', { name: 'Test Utility' }).click();
  await expect.poll(async () => (await wins(page)).map((w) => w.app)).toEqual(['test-utility']);
});

test('the folder pencil renames it, and the name is kept', async ({ page }) => {
  await session(page);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await page.locator('.overview-tile[data-tile="Utilities"]').click();
  const pencil = page.getByRole('dialog', { name: 'Utilities' }).getByRole('button', { name: 'Rename' });
  await expect(pencil).toBeFocused(); // GNOME focuses it when the folder opens
  await pencil.click();
  await page.keyboard.type('Tools'); // the old name is selected, so typing replaces it
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Tools' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.app-grid .overview-tile[data-tile="Utilities"]')).toHaveText('Tools');
  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await expect(page.locator('.app-grid .overview-tile[data-tile="Utilities"]')).toHaveText('Tools');
});

test('dragging a tile reorders the grid and the order is kept', async ({ page }) => {
  await session(page);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  const ids = () => page.locator('.app-grid .overview-tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-tile')));
  await expect.poll(ids).toEqual(['settings', 'Utilities', 'terminal', 'test-window', 'text-editor']); // the schema places the first two, the rest by name
  await page.locator('[data-tile="text-editor"]').dragTo(page.locator('[data-tile="terminal"]'));
  await expect.poll(ids).toEqual(['settings', 'Utilities', 'text-editor', 'terminal', 'test-window']);
  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await expect.poll(ids).toEqual(['settings', 'Utilities', 'text-editor', 'terminal', 'test-window']);
});

test('a visitor\'s app grid shows the workspace and the built apps', async ({ page }) => {
  await session(page, false);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await expect(page.locator('.app-grid .ws-preview')).toHaveCount(2); // GNOME keeps a spare empty workspace
  // Firefox, Files and App Center are pinned, so a fresh install's grid shows only these.
  const tilesShown = page.locator('.app-grid .overview-tile');
  await expect(tilesShown).toHaveText(['Settings', 'Utilities', 'Terminal', 'Text Editor']);
  await page.locator('.overview-tile[data-tile="Utilities"]').click();
  await expect(page.getByRole('dialog', { name: 'Utilities' }).locator('.overview-tile')).toHaveText(['Document Viewer', 'Image Viewer']);
});

test('the active workspace dot is the wide one', async ({ page }) => {
  await session(page);
  await launch(page);
  const dots = page.locator('.ws .dot');
  await expect(dots).toHaveCount(2);
  const [first, second] = [(await dots.nth(0).boundingBox())!, (await dots.nth(1).boundingBox())!];
  expect(first.width).toBeGreaterThan(second.width * 3);
});
