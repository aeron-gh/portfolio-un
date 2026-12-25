import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type W = { id: string; app: string; z: number; minimized: boolean };
type Hooks = { ubuntu: { launch: (app: string) => Promise<string>; close: (id: string) => void; windows: () => W[] } };
const launch = (page: Page, app = 'test-window') => page.evaluate((a) => (window as unknown as Hooks).ubuntu.launch(a), app);
const wins = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows());
const stack = async (page: Page) => (await wins(page)).sort((a, b) => b.z - a.z).map((w) => w.id);
const focused = (page: Page) => page.locator('.window[data-win]:not(.backdrop):not(.hidden)');
const list = (page: Page) => page.locator('.switcher-popup > .switcher-list');
const below = (page: Page) => page.locator('.app-windows .switcher-list');
const selected = (page: Page, where = list) => where(page).locator('.item-box[aria-selected="true"]');
const title = (page: Page) => page.locator('.switcher-popup > .switcher-list > .title');
const arrow = (page: Page, side: string) => page.locator(`.switcher-popup > .switcher-list > .edge${side}`);

async function session(page: Page, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

test('Alt+Tab shows a picture of each window with its app icon, and one title that follows the selection', async ({ page }) => {
  await session(page);
  const files = await launch(page, 'files');
  await launch(page, 'terminal');
  await page.keyboard.down('Alt');
  await page.keyboard.press('Tab');
  await expect(list(page).locator('.item-box')).toHaveCount(2);
  await expect(selected(page)).toHaveAttribute('data-id', files);
  await expect(title(page)).toHaveText('Home');
  const picture = selected(page).locator('.picture');
  await expect(picture).toContainText('Documents'); // what is in the window
  const [box, inside, icon] = [await selected(page).boundingBox(), await picture.boundingBox(), await selected(page).locator('.window-icon > img').boundingBox()];
  expect([box!.width, box!.height]).toEqual([140, 140]);
  expect(inside!.width).toBeCloseTo(128, 1); // 890 by 550 and 25px of shadow on each side
  expect(inside!.height).toBeCloseTo(81.7, 1);
  expect([icon!.x + 48 - box!.x, icon!.y + 48 - box!.y]).toEqual([134, 134]);
  await page.keyboard.press('Tab');
  await expect(title(page)).toContainText('ubuntu@');
  await page.keyboard.up('Alt');
  await expect(page.locator('.switcher-popup')).toHaveCount(0);
});

test('A minimised window comes last, so Alt+Tab after minimising goes to the window before', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await launch(page, 'test-utility');
  await launch(page);
  await page.keyboard.press('Meta+KeyH');
  await page.keyboard.press('Alt+Tab');
  await expect(focused(page)).toHaveAttribute('data-win', a);
});

test('W closes the selected window and the next one is selected; closing the last one ends the list', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  const b = await launch(page, 'test-utility');
  const c = await launch(page);
  await page.keyboard.down('Alt');
  await page.keyboard.press('Tab');
  await expect(selected(page)).toHaveAttribute('data-id', b);
  await page.keyboard.press('w');
  await expect(selected(page)).toHaveAttribute('data-id', a);
  await page.keyboard.press('F4');
  await expect(selected(page)).toHaveAttribute('data-id', c);
  await page.keyboard.press('w');
  await expect(page.locator('.switcher-popup')).toHaveCount(0);
  await page.keyboard.up('Alt');
  expect(await wins(page)).toHaveLength(0);
});

test('Super+Tab shows the windows of an app after half a second, and Down picks one of them', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  const b = await launch(page);
  const u = await launch(page, 'test-utility');
  await page.keyboard.down('Meta');
  await page.keyboard.press('Tab');
  await expect(selected(page)).toHaveAttribute('data-id', 'test-window');
  await expect(list(page).locator('.more')).toHaveCount(1);
  await expect(below(page)).toHaveCount(0);
  await expect(below(page).locator('.item-box')).toHaveCount(2);
  await expect(selected(page, below)).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await expect(selected(page, below)).toHaveAttribute('data-id', b);
  await page.keyboard.press('ArrowRight');
  await expect(selected(page, below)).toHaveAttribute('data-id', a);
  await page.keyboard.press('ArrowUp');
  await expect(below(page)).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.up('Meta');
  await expect(focused(page)).toHaveAttribute('data-win', a);
  expect(await stack(page)).toEqual([a, u, b]); // a picked window comes alone
});

test('Super+Tab to an app brings all its windows; Q quits the selected app', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  const b = await launch(page);
  const u = await launch(page, 'test-utility');
  await page.keyboard.press('Meta+Tab');
  await expect(focused(page)).toHaveAttribute('data-win', b);
  expect(await stack(page)).toEqual([b, a, u]);
  await page.keyboard.down('Meta');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(selected(page)).toHaveAttribute('data-id', 'test-window');
  await page.keyboard.press('q');
  await expect(selected(page)).toHaveAttribute('data-id', 'test-utility');
  await page.keyboard.up('Meta');
  await expect(focused(page)).toHaveAttribute('data-win', u);
  expect(await wins(page)).toHaveLength(1);
});

test('Alt+` opens the windows of the app in use at once; the wheel goes on to the next app', async ({ page }) => {
  await session(page);
  await launch(page, 'test-utility');
  const a = await launch(page);
  const b = await launch(page);
  await page.keyboard.down('Alt');
  await page.keyboard.press('Backquote');
  await expect(selected(page, below)).toHaveAttribute('data-id', a);
  await expect(list(page).locator('.outline')).toHaveAttribute('data-id', 'test-window');
  await page.keyboard.press('Backquote');
  await expect(selected(page, below)).toHaveAttribute('data-id', b);
  await page.mouse.wheel(0, 100);
  await expect(selected(page, below)).toHaveAttribute('data-id', a);
  await page.mouse.wheel(0, 100);
  await expect(selected(page)).toHaveAttribute('data-id', 'test-utility');
  await expect(below(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.up('Alt');
  await expect(focused(page)).toHaveAttribute('data-win', b);
});

test('With the windows of an app open, the mouse can cross another app on its way down to them', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await launch(page);
  await launch(page, 'test-utility');
  await page.keyboard.down('Meta');
  await page.keyboard.press('Tab');
  await expect(below(page).locator('.item-box')).toHaveCount(2);
  await page.waitForTimeout(100); // the pointer counts 500ms after the last key
  const over = async (target: ReturnType<Page['locator']>) => {
    const r = (await target.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 2 });
  };
  await over(list(page).locator('[data-id="test-utility"]'));
  await over(below(page).locator(`[data-id="${a}"]`));
  await expect(selected(page, below)).toHaveAttribute('data-id', a);
  await page.waitForTimeout(250);
  await expect(selected(page)).toHaveAttribute('data-id', 'test-window');
  await over(list(page).locator('[data-id="test-utility"]'));
  await expect(selected(page)).toHaveAttribute('data-id', 'test-utility'); // it stays there for 200ms
  await over(list(page).locator('[data-id="test-window"]'));
  await expect(below(page).locator('.item-box')).toHaveCount(2);
  await below(page).locator(`[data-id="${a}"]`).click();
  await expect(focused(page)).toHaveAttribute('data-win', a);
  await page.keyboard.up('Meta');
});

test('More windows than fit: the row scrolls to the selected one, with an arrow where it goes on', async ({ page }) => {
  await session(page, 700);
  for (let i = 0; i < 6; i++) await launch(page);
  await page.keyboard.down('Alt');
  await page.keyboard.press('Tab');
  await expect(arrow(page, '.right')).toHaveCount(1);
  await expect(arrow(page, ':not(.right)')).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(arrow(page, ':not(.right)')).toHaveCount(1);
  await expect(arrow(page, '.right')).toHaveCount(0);
  await expect.poll(async () => { const r = (await selected(page).boundingBox())!; return Math.round(r.x + r.width); }).toBe(687);
  await page.keyboard.up('Alt');
});
