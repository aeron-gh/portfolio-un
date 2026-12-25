// The list that Ubuntu's Tiling Assistant shows after tiling. Sizes, places and keys measured on Ubuntu 26.04.
import { expect, test, type Page } from '@playwright/test';

type W = { id: string; app: string; state: string; minimized: boolean };
type Hooks = { ubuntu: { launch: (app: string) => Promise<string>; windows: () => W[]; overview: () => { mode: string } } };
const launch = (page: Page, app = 'test-window') => page.evaluate((a) => (window as unknown as Hooks).ubuntu.launch(a), app);
const states = (page: Page) => page.evaluate(() => Object.fromEntries((window as unknown as Hooks).ubuntu.windows().map((w) => [w.id, w.state])));
const popup = (page: Page) => page.locator('.switcher-popup');
const list = (page: Page) => page.locator('.switcher-popup > .switcher-list');
const app = (page: Page) => list(page).locator('.item-box[aria-selected="true"]');
const below = (page: Page) => page.locator('.app-windows .item-box');
const picked = (page: Page) => page.locator('.app-windows .item-box[aria-selected="true"]');
const shade = (page: Page) => page.locator('.tiling-shade');
const box = async (page: Page, selector: string) => Object.values((await page.locator(selector).boundingBox())!);

async function session(page: Page, prefs: Record<string, unknown> = {}) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript((value) => localStorage.setItem('ubuntu.prefs.v1', value), JSON.stringify(prefs));
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

test('Tiling a window offers the other apps in the middle of the free half, over a dark shade', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  const u = await launch(page, 'test-utility');
  await launch(page);
  const tiled = await launch(page);
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(list(page).locator('.item-box')).toHaveCount(2);
  await expect(app(page)).toHaveAttribute('data-id', 'test-window');
  expect(await box(page, '.switcher-popup > .switcher-list')).toEqual([1311, 480, 290, 152]);
  expect(await box(page, '.switcher-popup .item-box[data-id="test-utility"] img')).toEqual([1477, 499, 96, 96]);
  expect(await box(page, '.tiling-shade')).toEqual([67, 32, 1853, 1048]); // not the dock and the top bar
  await expect(shade(page)).toHaveCSS('opacity', /^0\.70/);
  const over = (id: string) => page.evaluate((w) => {
    const z = (e: Element) => Number(getComputedStyle(e).zIndex);
    return z(document.querySelector(`[data-win="${w}"]`)!) > z(document.querySelector('.tiling-shade')!);
  }, id);
  expect([await over(tiled), await over(a), await over(u)]).toEqual([true, false, false]);
  await expect(below(page)).toHaveCount(2); // half a second later
  expect((await page.locator('.app-windows').boundingBox())!.y).toBe(656);
});

test('Down goes to the windows of the app, and Enter puts the selected one into the free half', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  const b = await launch(page);
  const c = await launch(page);
  await page.keyboard.press('Meta+ArrowRight');
  await expect(app(page)).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(picked(page)).toHaveAttribute('data-id', b);
  await page.keyboard.press('ArrowRight');
  await expect(picked(page)).toHaveAttribute('data-id', a);
  await page.keyboard.press('ArrowDown'); // back to the apps
  await expect(below(page)).toHaveCount(0);
  await page.keyboard.press('s');
  await page.keyboard.press('d');
  await page.keyboard.press('Enter');
  await expect(popup(page)).toHaveCount(0);
  await expect(shade(page)).toHaveCount(0);
  expect(await states(page)).toEqual({ [a]: 'tiled-left', [b]: 'normal', [c]: 'tiled-right' });
  await expect(page.locator('.window[data-win]:not(.backdrop)')).toHaveAttribute('data-win', a);
});

test('Arrows and letters choose an app, Super alone does nothing, and Tab closes the list', async ({ page }) => {
  await session(page);
  await launch(page, 'test-utility');
  await launch(page);
  const tiled = await launch(page);
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(app(page)).toHaveAttribute('data-id', 'test-window');
  for (const [key, id] of [['ArrowRight', 'test-utility'], ['Meta+ArrowLeft', 'test-window'], ['l', 'test-utility'], ['a', 'test-window']]) {
    await page.keyboard.press(key);
    await expect(app(page)).toHaveAttribute('data-id', id);
  }
  await page.keyboard.press('Meta');
  expect(await page.evaluate(() => (window as unknown as Hooks).ubuntu.overview().mode)).toBe('hidden');
  await page.waitForTimeout(1700); // the other lists pick by themselves after 1.5s without a key
  await expect(popup(page)).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(popup(page)).toHaveCount(0);
  expect(Object.entries(await states(page)).filter(([, s]) => s !== 'normal')).toEqual([[tiled, 'tiled-left']]);
});

test('Shift fills the first half of the free space, and the rest is offered next, with a minimised window last', async ({ page }) => {
  await session(page);
  const hidden = await launch(page, 'test-utility');
  await page.keyboard.press('Meta+KeyH');
  const a = await launch(page);
  const b = await launch(page);
  const c = await launch(page);
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(app(page)).toBeVisible();
  await page.keyboard.press('Shift+Enter');
  await expect.poll(async () => (await states(page))[b]).toBe('tiled-tr');
  await expect(list(page)).toHaveCount(1);
  expect(await box(page, '.switcher-popup > .switcher-list')).toEqual([1311, 742, 290, 152]); // in the last quarter
  await page.keyboard.press('ArrowRight');
  await expect(app(page)).toHaveAttribute('data-id', 'test-utility');
  await page.keyboard.press('Enter');
  await expect(popup(page)).toHaveCount(0);
  expect(await states(page)).toEqual({ [hidden]: 'tiled-br', [a]: 'normal', [b]: 'tiled-tr', [c]: 'tiled-left' });
  await expect(page.locator(`[data-win="${hidden}"]`)).toBeVisible();
});

test('A click beside the list closes it, and a right click there picks the selected window, even one with that tile', async ({ page }) => {
  await session(page);
  const a = await launch(page);
  await page.keyboard.press('Meta+ArrowRight');
  await launch(page, 'test-utility'); // over it, so the right half counts as free
  const c = await launch(page);
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(app(page)).toHaveAttribute('data-id', 'test-utility');
  await page.mouse.click(300, 700);
  await expect(popup(page)).toHaveCount(0);
  expect(await states(page)).toMatchObject({ [a]: 'tiled-right', [c]: 'tiled-left' });
  await page.keyboard.press('Meta+ArrowLeft'); // off
  await page.keyboard.press('Meta+ArrowLeft');
  await expect(app(page)).toHaveAttribute('data-id', 'test-utility');
  await page.keyboard.press('ArrowRight');
  await page.mouse.click(300, 700, { button: 'right' });
  await expect(popup(page)).toHaveCount(0);
  await expect(page.locator('.window[data-win]:not(.backdrop)')).toHaveAttribute('data-win', a);
  expect(await states(page)).toMatchObject({ [a]: 'tiled-right', [c]: 'tiled-left' });
});

test('Without tile groups there is no list', async ({ page }) => {
  await session(page, { tileGroups: false });
  await launch(page);
  const b = await launch(page);
  await page.keyboard.press('Meta+ArrowLeft');
  expect((await states(page))[b]).toBe('tiled-left');
  await page.waitForTimeout(300);
  await expect(popup(page)).toHaveCount(0);
});
