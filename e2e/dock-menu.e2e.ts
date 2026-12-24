import { expect, test, type Page } from '@playwright/test';

// The dock menu of a running app: All Windows with its small pictures, Files' folders, App Details.
type Win = { id: string; app: string; title: string; workspace: number };
type Hooks = { ubuntu: { launch(app: string, args?: unknown): Promise<string>; windows(): Win[]; focused(): string | null } };

async function session(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dock')).toBeVisible();
}
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([a, b]) => (window as unknown as Hooks).ubuntu.launch(a as string, b), [app, args] as const);
const wins = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows());
const front = (page: Page) => page.locator('.window[data-win]:not(.backdrop)').getAttribute('data-win');
const menu = (page: Page) => page.locator('.app-menu');
const row = (page: Page) => menu(page).getByRole('menuitem', { name: 'All Windows' });
const pictures = (page: Page) => menu(page).locator('.item.inside');
async function openMenu(page: Page, app: string) {
  await page.locator(`.dock .tile[data-app="${app}"]`).click({ button: 'right' });
  await expect(menu(page)).toBeFocused();
}
const labels = (page: Page) => menu(page).locator('.item:not(.inside)').allInnerTexts().then((l) => l.map((t) => t.trim()));

test.describe('All Windows', () => {
  test('it unfolds in the menu, one small picture for each window, and a click on one brings that window', async ({ page }) => {
    await session(page);
    await page.setViewportSize({ width: 1280, height: 1000 }); // room for the whole menu
    const a = await launch(page, 'files', { path: '/home/ubuntu/Music' });
    const b = await launch(page, 'files', { path: '/home/ubuntu/Videos' });
    await openMenu(page, 'files');
    await expect(pictures(page).first()).toBeHidden();
    const closed = (await menu(page).boundingBox())!;
    await row(page).click();
    await expect(row(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(menu(page).locator('.item.inside > .title')).toHaveText(['Videos', 'Music']); // the one used last comes first
    const open = (await menu(page).boundingBox())!;
    expect([closed.width, open.width]).toEqual([280, 280]); // measured in the real one
    expect(open.height - closed.height).toBe(15 + 150 + 18 + 7 + 7 + 150 + 18 + 15 + 8);
    expect(await front(page)).toBe(b);
    await pictures(page).nth(1).click();
    await expect(menu(page)).toHaveCount(0);
    expect(await front(page)).toBe(a);
  });

  test('the picture is a small copy of the window, scrolled as it is, and not a second window for the page', async ({ page }) => {
    await session(page);
    const id = await launch(page, 'files', { path: '/home/ubuntu' });
    const copies = page.locator('.app-menu .window');
    await expect(page.locator(`[data-win="${id}"] .sidebar`)).toBeVisible();
    await page.locator(`[data-win="${id}"] .sidebar`).evaluate((e) => (e.id = 'only-once'));
    await openMenu(page, 'files');
    await expect(copies).toHaveCount(0); // drawn only when it is unfolded
    await row(page).click();
    await expect(copies).toHaveCount(1);
    await expect(copies).toContainText('Documents');
    await expect(page.locator(`[data-win="${id}"]`)).toHaveCount(1);
    await expect(page.locator('#only-once')).toHaveCount(1);
    const box = (await copies.boundingBox())!;
    expect(box.x - (await menu(page).boundingBox())!.x).toBeCloseTo(22 + 25 * 0.25, 2); // measured
    expect(box.width).toBeCloseTo(890 * 0.25, 1);
    expect(box.height).toBeCloseTo((550 * 0.25 * 143) / 150, 1);
  });

  test('its cross closes that window, the menu stays, and Quit counts one step late', async ({ page }) => {
    await session(page);
    for (let i = 0; i < 3; i++) await launch(page, 'files');
    await openMenu(page, 'files');
    await row(page).click();
    const cross = pictures(page).first().getByRole('button', { name: 'Close' });
    await page.mouse.move(900, 100);
    await expect(cross).toHaveCSS('opacity', '0');
    for (const [left, quit] of [[2, 'Quit 3 Windows'], [1, 'Quit 2 Windows'], [0, 'Quit']] as const) {
      await pictures(page).first().hover();
      await expect(cross).toHaveCSS('opacity', '1');
      await cross.click();
      await expect(pictures(page)).toHaveCount(left);
      expect((await wins(page)).length).toBe(left);
      expect((await labels(page)).at(-1)).toBe(quit);
    }
    await expect(row(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(row(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(row(page)).not.toHaveClass(/active/);
    expect((await menu(page).boundingBox())!.width).toBe(280); // as wide as before
  });

  test('a closed window\'s picture shrinks away once, also when the window list changes meanwhile', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await session(page);
    for (let i = 0; i < 2; i++) await launch(page, 'files');
    await openMenu(page, 'files');
    await row(page).click();
    await page.evaluate(() => {
      const count = { runs: 0 };
      Object.assign(window, { count });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...a: Parameters<typeof animate>) {
        if (!this.matches('.item.inside')) return animate.apply(this, a);
        count.runs++;
        return animate.call(this, a[0], 1000); // slow enough for the next window to open meanwhile
      };
    });
    const ids = (await wins(page)).map((w) => w.id);
    await pictures(page).first().hover();
    await pictures(page).first().getByRole('button', { name: 'Close' }).click();
    await expect.poll(async () => (await wins(page)).length).toBe(1);
    await launch(page, 'test-window');
    expect(await pictures(page).count()).toBe(2); // still shrinking
    await expect(pictures(page)).toHaveCount(1);
    expect(ids).toContain((await pictures(page).getAttribute('data-id'))!.slice(4));
    expect(await page.evaluate(() => (window as unknown as { count: { runs: number } }).count.runs)).toBe(1);
  });

  test('the menu goes with the icon of an app that is not pinned', async ({ page }) => {
    await session(page);
    await launch(page, 'test-window');
    await openMenu(page, 'test-window');
    await row(page).click();
    await pictures(page).hover();
    await pictures(page).getByRole('button', { name: 'Close' }).click();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.locator('.dock .tile[data-app="test-window"]')).toHaveCount(0);
  });

  test('windows of another workspace come after a line; a click goes there', async ({ page }) => {
    await session(page);
    await launch(page, 'files', { path: '/home/ubuntu/Videos' }); // an empty workspace would go away
    const far = await launch(page, 'files', { path: '/home/ubuntu/Music' });
    await page.keyboard.press('Control+Alt+Shift+ArrowRight');
    await page.keyboard.press('Control+Alt+ArrowLeft');
    await openMenu(page, 'files');
    await row(page).click();
    const inside = await menu(page).locator('.folded > *').evaluateAll((l) => l.map((e) => (e.classList.contains('separator') ? '|' : e.getAttribute('aria-label'))));
    expect(inside).toEqual(['Videos', '|', 'Music']);
    await pictures(page).nth(1).click();
    expect(await front(page)).toBe(far);
    await expect(page.locator('.ws .dot').nth(1)).toHaveClass(/active/);
  });

  test('from the keyboard: Right unfolds it and goes in, Left folds it back, Enter brings the window', async ({ page }) => {
    await session(page);
    const a = await launch(page, 'files', { path: '/home/ubuntu/Music' });
    await launch(page, 'files', { path: '/home/ubuntu/Videos' });
    await openMenu(page, 'files');
    const active = menu(page).locator('.item.active');
    const press = (...keys: string[]) => keys.reduce((p, k) => p.then(() => page.keyboard.press(k)), Promise.resolve());
    await press('ArrowDown', 'ArrowRight');
    await expect(active).toHaveAttribute('aria-label', 'Videos');
    await press('ArrowLeft');
    await expect(active).toHaveText('All Windows');
    await expect(row(page)).toHaveAttribute('aria-expanded', 'false');
    await press('ArrowDown');
    await expect(active).toHaveText('New Window'); // what is folded away is passed over
    await press('ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown');
    await expect(active).toHaveAttribute('aria-label', 'Music');
    await press('Enter');
    expect(await front(page)).toBe(a);
  });

  test('many windows: the menu ends above the screen\'s edge, and only the pictures scroll', async ({ page }) => {
    await session(page);
    for (let i = 0; i < 6; i++) await launch(page, 'files');
    await openMenu(page, 'files');
    await row(page).click();
    await expect(menu(page).getByRole('menuitem', { name: 'Quit 6 Windows' })).toBeInViewport({ ratio: 1 });
    const fold = menu(page).locator('.folded');
    expect(await fold.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    // As high as the work area and 6px above the edge, so it covers a bit of the top bar (measured).
    expect(await menu(page).boundingBox()).toMatchObject({ y: 26, height: 768 });
    const bar = menu(page).locator('.scrollbar');
    await expect(bar).toHaveCSS('width', '8px'); // the Shell's own bar, which does not fade
    await expect(bar).toHaveCSS('opacity', '1');
    const share = await fold.evaluate((e) => e.clientHeight / e.scrollHeight);
    expect((await bar.locator('.slider').boundingBox())!.height / (await bar.boundingBox())!.height).toBeCloseTo(share, 2);
    await pictures(page).last().hover(); // scrolls down to it
    expect(await fold.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  });
});

test.describe('what an app adds', () => {
  const FOLDERS = ['Documents', 'Downloads', 'Music', 'Pictures', 'Videos'];

  test('Files adds its bookmarks by name while it runs; one opens in a new window', async ({ page }) => {
    await session(page);
    await openMenu(page, 'files');
    expect(await labels(page)).toEqual(['New Window', 'Unpin']);
    await page.keyboard.press('Escape');
    await launch(page, 'files', { path: '/home/ubuntu/Music' });
    await openMenu(page, 'files');
    expect(await labels(page)).toEqual(['All Windows', 'New Window', ...FOLDERS, 'Unpin', 'Quit']);
    await menu(page).getByRole('menuitem', { name: 'Music', exact: true }).last().click();
    await expect.poll(async () => (await wins(page)).map((w) => w.title)).toEqual(['Music', 'Music']);
  });

  test('they stay for 12 seconds after its last window', async ({ page }) => {
    await page.clock.install();
    await session(page);
    await launch(page, 'files');
    await page.keyboard.press('Alt+F4');
    await expect.poll(async () => (await wins(page)).length).toBe(0);
    await page.clock.fastForward(11_000);
    await openMenu(page, 'files');
    expect(await labels(page)).toEqual(['New Window', ...FOLDERS, 'Unpin']);
    await page.keyboard.press('Escape');
    await page.clock.fastForward(1_500);
    await openMenu(page, 'files');
    expect(await labels(page)).toEqual(['New Window', 'Unpin']);
  });

  test('a snap has App Details, which opens App Center', async ({ page }) => {
    await session(page);
    await openMenu(page, 'firefox');
    expect(await labels(page)).toEqual(['New Window', 'New Private Window', 'Open Profile Manager', 'Unpin', 'App Details']);
    await menu(page).getByRole('menuitem', { name: 'App Details' }).click();
    await expect(page.locator('.window[data-app="app-center"]')).toBeVisible();
  });
});
