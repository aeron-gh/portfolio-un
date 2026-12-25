// What the Multitasking and Ubuntu Desktop pages of Settings do to the shell. Sizes and places measured on Ubuntu 26.04.
import { expect, test, type Page } from '@playwright/test';

type Rect = { x: number; y: number; w: number; h: number };
type Win = { id: string; app: string; state: string; workspace: number; z: number; rect: Rect };
type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; close: (id: string) => void; windows: () => Win[]; overview: () => { mode: string } } };

const PREFS = 'ubuntu.prefs.v1';

async function session(page: Page, prefs: Record<string, unknown> = {}, size = { width: 1920, height: 1080 }) {
  await page.setViewportSize(size);
  await page.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, [PREFS, JSON.stringify(prefs)] as const);
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
const launch = (page: Page, app = 'test-window', args?: unknown) => page.evaluate(([a, b]) => (window as unknown as Hooks).ubuntu.launch(a as string, b), [app, args]);
const wins = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows());
const win = async (page: Page, id: string) => (await wins(page)).find((w) => w.id === id)!;
const mode = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.overview().mode);
const dock = (page: Page) => page.locator('nav.dock');
const tile = (page: Page, app: string) => page.locator(`.dock .tile[data-app="${app}"]`);
const icon = (page: Page, path: string) => page.locator(`.desktop-icon[data-path="${path}"]`);
const HOME = '/home/ubuntu';
const README = `${HOME}/Desktop/README.md`;

/** The header bar of a window follows the pointer to a place, in steps. */
async function dragTo(page: Page, id: string, x: number, y: number) {
  const { rect } = await win(page, id);
  await page.mouse.move(rect.x + rect.w / 2, rect.y + 12);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 8 });
}
/** In the Settings window: a row of a list, then one of its choices. */
async function choose(page: Page, row: string, option: string) {
  const settings = page.locator('.window[data-app="settings"]');
  await settings.locator('button.adw-row').filter({ hasText: row }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test.describe('the place of the dock', () => {
  const cases = [
    { name: 'left', prefs: {}, dock: [0, 32, 67, 1048], area: [67, 32, 1853, 1048], clock: 993 },
    { name: 'right', prefs: { dockSide: 'right' }, dock: [1853, 32, 67, 1048], area: [0, 32, 1853, 1048], clock: 926 },
    { name: 'bottom', prefs: { dockSide: 'bottom' }, dock: [0, 1013, 1920, 67], area: [0, 32, 1920, 981], clock: 960 },
    { name: 'left, with icons of 64px', prefs: { dockSize: 64 }, dock: [0, 32, 83, 1048], area: [83, 32, 1837, 1048], clock: 1001 },
  ];
  for (const c of cases) {
    test(c.name, async ({ page }) => {
      await session(page, c.prefs);
      expect(Object.values((await dock(page).boundingBox())!)).toEqual(c.dock);
      const id = await launch(page);
      await page.locator(`.window[data-win="${id}"] .title`).dblclick();
      await expect.poll(async () => Object.values((await win(page, id)).rect)).toEqual(c.area);
      const clock = (await page.locator('.panel .clock').boundingBox())!;
      expect(Math.abs(clock.x + clock.width / 2 - c.clock)).toBeLessThanOrEqual(1);
    });
  }

  test('as a box, it is as long as its icons and stands in the middle of its side', async ({ page }) => {
    await session(page, { dockPanel: false });
    const box = (await dock(page).boundingBox())!;
    expect(box.width).toBe(71);
    expect(box.height).toBeLessThan(500);
    expect(Math.abs(box.y + box.height / 2 - (32 + 1048 / 2))).toBeLessThanOrEqual(1);
  });
});

test('a choice in Settings moves the dock at once, and a maximised window with it', async ({ page }) => {
  await session(page);
  const id = await launch(page);
  await page.locator(`.window[data-win="${id}"] .title`).dblclick();
  await launch(page, 'settings', { page: 'ubuntu' });
  await choose(page, 'Position on Screen', 'Bottom');
  await expect(dock(page)).toHaveClass(/bottom/);
  await expect.poll(async () => (await win(page, id)).rect).toEqual({ x: 0, y: 32, w: 1920, h: 981 });
});

test('the label and the menu of an icon open away from the edge', async ({ page }) => {
  await session(page, { dockSide: 'bottom' });
  await tile(page, 'files').hover();
  const label = (await page.locator('.dash-label').boundingBox())!;
  expect(label.y + label.height).toBe(1011);
  await tile(page, 'files').click({ button: 'right' });
  const menu = (await page.getByRole('menu').boundingBox())!;
  expect(menu.y + menu.height).toBeLessThanOrEqual(1013);
  expect(menu.x).toBe(6);
});

test('small and big docks use the drawings the theme made for that size', async ({ page }) => {
  await session(page, { dockSize: 64 });
  await expect.poll(() => tile(page, 'files').locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(256);
  await page.evaluate((k) => localStorage.setItem(k, '{"dockSize":24}'), PREFS);
  await session(page);
  await expect.poll(() => tile(page, 'files').locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(48); // 24px, twice as dense
});

test('the dock works without the Trash', async ({ page }) => {
  await session(page, { dockTrash: false });
  await expect(tile(page, 'files')).toBeVisible();
  await expect(page.locator('.dock [data-app="trash"], .dock .separator')).toHaveCount(0);
});

test.describe('auto-hide', () => {
  test('the dock hides only under a window, and the pointer at the edge calls it back', async ({ page }) => {
    await session(page, { dockAutohide: true });
    await expect(dock(page)).toBeVisible();
    const id = await launch(page);
    await expect(dock(page)).toBeVisible(); // the window stands clear of it
    await page.locator(`.window[data-win="${id}"] .title`).dblclick();
    await expect.poll(async () => (await win(page, id)).rect).toEqual({ x: 0, y: 32, w: 1920, h: 1048 });
    await expect(dock(page)).toBeHidden();
    await page.mouse.move(0, 600);
    await expect(dock(page)).toBeVisible();
    await tile(page, 'files').click({ button: 'right' });
    await page.mouse.move(900, 700);
    await page.waitForTimeout(400);
    await expect(dock(page)).toBeVisible(); // its menu is open
    await page.keyboard.press('Escape');
    await expect(dock(page)).toBeHidden();
  });

  test('the Overview always shows it', async ({ page }) => {
    await session(page, { dockAutohide: true });
    const id = await launch(page);
    await page.locator(`.window[data-win="${id}"] .title`).dblclick();
    await expect(dock(page)).toBeHidden();
    await page.keyboard.press('Meta');
    await expect(dock(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dock(page)).toBeHidden();
  });
});

test.describe('the hot corner', () => {
  test('the pointer in the top left corner opens the Overview, and the next time closes it', async ({ page }) => {
    await session(page, { hotCorner: true });
    await expect(page.locator('.corner')).toBeAttached();
    await page.mouse.move(300, 300);
    await page.mouse.move(0, 0);
    await expect.poll(() => mode(page)).toBe('windows');
    await page.waitForTimeout(600); // not twice within half a second
    await page.mouse.move(300, 300);
    await page.mouse.move(0, 0);
    await expect.poll(() => mode(page)).toBe('hidden');
  });

  test('it does nothing while it is off, as on a new Ubuntu', async ({ page }) => {
    await session(page);
    await page.mouse.move(300, 300);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    expect(await mode(page)).toBe('hidden');
  });
});

test.describe('workspaces', () => {
  test('a fixed number shows that many, empty or not, and no more', async ({ page }) => {
    await session(page, { dynamicWorkspaces: false, workspaces: 3 });
    await expect(page.locator('.ws .dot')).toHaveCount(3);
    await launch(page);
    await expect(page.locator('.ws .dot')).toHaveCount(3);
    await page.keyboard.press('Meta');
    await expect(page.locator('.ws-thumb')).toHaveCount(3);
    await expect(page.locator('.ws-card.prev')).toHaveCount(0);
    await page.locator('.ws-thumb').nth(2).click();
    await expect(page.locator('.ws-card.prev')).toHaveCount(1);
    await expect(page.locator('.ws-card.next')).toHaveCount(0); // the last one
  });

  test('with one workspace there is nothing beside it', async ({ page }) => {
    await session(page, { dynamicWorkspaces: false, workspaces: 1 });
    await expect(page.locator('.ws .dot')).toHaveCount(1);
    await page.keyboard.press('Meta');
    await expect(page.locator('.ws-card')).toHaveCount(1);
    await expect(page.locator('.ws-thumb')).toHaveCount(0);
  });

  test('windows of a workspace that goes away move to the last one', async ({ page }) => {
    await session(page, { dynamicWorkspaces: false, workspaces: 4 });
    const id = await launch(page);
    for (let i = 0; i < 3; i++) await page.keyboard.press('Control+Alt+Shift+ArrowRight');
    await expect.poll(async () => (await win(page, id)).workspace).toBe(3);
    await launch(page, 'settings', { page: 'multitasking' });
    const number = page.locator('.window[data-app="settings"]').getByRole('spinbutton', { name: 'Number of Workspaces' });
    await number.fill('2');
    await number.press('Enter');
    await expect(page.locator('.ws .dot')).toHaveCount(2);
    await expect.poll(async () => (await win(page, id)).workspace).toBe(1);
  });

  for (const only of [false, true]) {
    test(`the dock ${only ? 'leaves out' : 'shows'} the windows of other workspaces ${only ? 'when told to' : 'by default'}`, async ({ page }) => {
      await session(page, { dynamicWorkspaces: false, workspaces: 2, currentWorkspaceOnly: only });
      await launch(page);
      await expect(tile(page, 'test-window')).toHaveCount(1);
      await page.keyboard.press('Control+Alt+ArrowRight');
      await expect(page.locator('.ws .dot').nth(1)).toHaveClass(/active/);
      await expect(tile(page, 'test-window')).toHaveCount(only ? 0 : 1);
    });
  }
});

test.describe('tiling', () => {
  test('without Enhanced Tiling, Mutter tiles halves only, near the sides, and offers no other window', async ({ page }) => {
    await session(page, { tiling: false, edgeTiling: true });
    const id = await launch(page);
    await launch(page);
    await dragTo(page, id, 67 + 40, 40); // the corner: a quarter with the extension
    await expect(page.locator('.tile-preview')).toBeVisible();
    await page.mouse.up();
    await expect.poll(async () => (await win(page, id)).state).toBe('tiled-left');
    await expect(page.locator('.switcher-popup')).toHaveCount(0);
  });

  test('with both off, a window at the side stays as it is', async ({ page }) => {
    await session(page, { tiling: false, edgeTiling: false });
    const id = await launch(page);
    await dragTo(page, id, 70, 500);
    await expect(page.locator('.tile-preview')).toHaveCount(0);
    await page.mouse.up();
    expect((await win(page, id)).state).toBe('normal');
  });

  for (const groups of [true, false]) {
    test(`two windows tiled side by side ${groups ? 'come' : 'do not come'} forward together ${groups ? '' : 'without tile groups'}`, async ({ page }) => {
      await session(page, { tileGroups: groups, tilingPopup: false });
      const a = await launch(page);
      const b = await launch(page);
      await dragTo(page, a, 70, 500);
      await page.mouse.up();
      await dragTo(page, b, 1919, 500);
      await page.mouse.up();
      const over = await launch(page);
      await page.mouse.click(300, 900); // window a
      await expect.poll(async () => (await win(page, a)).z > (await win(page, over)).z).toBe(true);
      expect((await win(page, b)).z > (await win(page, over)).z).toBe(groups);
    });
  }
});

test.describe('desktop icons', () => {
  const at = async (page: Page, path: string) => {
    const b = (await icon(page, path).boundingBox())!;
    return [Math.round(b.x + b.width / 2), Math.round(b.y)];
  };

  test('the two bigger sizes are drawn from the big art', async ({ page }) => {
    const drawn = () => icon(page, HOME).locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth);
    await session(page);
    await expect.poll(drawn).toBe(256);
    await launch(page, 'settings', { page: 'ubuntu' });
    await choose(page, 'Size', 'Small');
    await expect.poll(drawn).toBe(96);
  });

  test('another size keeps their place on the screen, and coming back brings the old one', async ({ page }) => {
    await session(page);
    await expect(icon(page, HOME)).toBeVisible();
    const [home, readme] = [await at(page, HOME), await at(page, README)];
    await launch(page, 'settings', { page: 'ubuntu' });
    await choose(page, 'Size', 'Tiny');
    await expect(icon(page, HOME).locator('img')).toHaveAttribute('width', '36');
    expect(Math.abs((await at(page, HOME))[0] - 1799)).toBeLessThanOrEqual(1); // one cell from the corner, as measured
    await choose(page, 'Size', 'Normal');
    await expect.poll(() => at(page, HOME)).toEqual(home);
    expect(await at(page, README)).toEqual(readme);
  });

  test('the Home folder can go, and nothing falls into its place', async ({ page }) => {
    await session(page);
    const readme = await at(page, README);
    await launch(page, 'settings', { page: 'ubuntu' });
    await page.getByRole('switch', { name: 'Show Home Folder' }).click();
    await expect(icon(page, HOME)).toHaveCount(0);
    expect(await at(page, README)).toEqual(readme);
  });

  test('the corner is for new icons: the old ones stay', async ({ page }) => {
    await session(page);
    const home = await at(page, HOME);
    await launch(page, 'settings', { page: 'ubuntu' });
    await choose(page, 'Position of New Icons', 'Top Left');
    expect(await at(page, HOME)).toEqual(home);
    await page.evaluate(() => (window as unknown as Hooks).ubuntu.windows().forEach((w) => (window as unknown as Hooks).ubuntu.close(w.id)));
    await icon(page, README).click();
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    const copy = page.locator('.desktop-icon', { hasText: 'copy' });
    await expect(copy).toBeVisible();
    expect((await copy.boundingBox())!.x).toBeLessThan(200);
  });
});

test('the Overview shows the wallpaper of the whole screen, cut to the work area', async ({ page }) => {
  await session(page);
  await page.keyboard.press('Meta');
  const card = page.locator('.ws-card').first();
  await expect(card).toBeVisible();
  const at = await card.evaluate((e) => {
    const s = getComputedStyle(e, '::before');
    return { card: Math.round(e.getBoundingClientRect().width), left: parseFloat(s.left), width: parseFloat(s.width) };
  });
  expect(at.card).toBe(1592);
  expect(at.left).toBeCloseTo((-67 * 1592) / 1853, 0);
  expect(at.width).toBeCloseTo((1920 * 1592) / 1853, 0);
});
