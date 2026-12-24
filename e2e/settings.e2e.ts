import { expect, test, type Page } from '@playwright/test';

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; windows: () => { app: string }[]; lock: () => void } };

async function login(page: Page, query = '?test-apps') {
  await page.goto(`/desktop/${query}`);
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
const launch = (page: Page, id?: string) => page.evaluate((id) => (window as unknown as Hooks).ubuntu.launch('settings', id && { page: id }), id);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.settings.v1') ?? '{}'));

async function open(page: Page, id?: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page);
  await launch(page, id);
  await expect(settings(page)).toBeVisible();
  if (id === 'background') await expect(settings(page).getByRole('button', { name: 'Default' })).toBeVisible();
}

/** The name of the control with the keyboard focus. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement!;
    return a.getAttribute('aria-label') ?? a.querySelector('.name')?.textContent ?? a.textContent!.trim();
  });
/** The old screen still lies over the new one. */
const fading = (page: Page) =>
  page.evaluate(() => document.getAnimations().some((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition-old')));
const KEYS: Record<string, string> = { down: 'ArrowDown', up: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight', tab: 'Tab', back: 'Shift+Tab' };

test('visitors do not see Settings yet', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, '');
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await expect(page.locator('.app-grid .overview-tile').first()).toBeVisible();
  await expect(page.locator('.app-grid [data-tile="settings"]')).toHaveCount(0);
});

test('the window opens at its real size on Wi-Fi, and remembers the last page', async ({ page }) => {
  await open(page);
  expect(await settings(page).boundingBox()).toMatchObject({ width: 980, height: 640 }); // cc-window.blp
  await expect(settings(page).locator('.row.selected')).toHaveText('Wi-Fi');
  await settings(page).getByRole('button', { name: 'Sound', exact: true }).click();
  await expect(settings(page).locator('[data-page="sound"]')).toBeVisible();
  await page.reload();
  await login(page);
  await launch(page);
  await expect(settings(page).locator('[data-page="sound"]')).toBeVisible();
});

test('there is one Settings window: opening a page again uses it', async ({ page }) => {
  await open(page, 'background');
  await launch(page, 'power');
  await expect(settings(page).locator('[data-page="power"]')).toBeVisible();
  await expect(settings(page)).toHaveCount(1);
  await page.keyboard.press('Alt+ArrowLeft'); // back to the page before
  await expect(settings(page).locator('[data-page="background"]')).toBeVisible();
});

test('the Dark style changes the whole desktop under the screen fade, and is saved', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'background');
  await settings(page).getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'dark');
  await expect.poll(() => fading(page)).toBe(true);
  await expect(page.locator('.wall.real')).toHaveCSS('animation-duration', '0s'); // the wallpaper changes at once under it
  // A click during the fade reaches the new screen.
  await settings(page).getByRole('button', { name: 'Blue', exact: true }).click({ force: true });
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))).toBe('#0073e5');
  await expect(settings(page).getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await saved(page)).toMatchObject({ style: 'dark', accent: 'blue' });
  await expect.poll(() => fading(page)).toBe(false);
});

test('with reduced motion (as in all other tests) the style changes at once', async ({ page }) => {
  await open(page, 'background');
  await settings(page).getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'dark');
  await page.waitForTimeout(100);
  expect(await fading(page)).toBe(false);
});

test('a wallpaper fades in over the old one, and has a picture for each style', async ({ page }) => {
  await open(page, 'background');
  const box = settings(page).getByRole('group', { name: 'Background' });
  await expect(box.getByRole('button')).toHaveCount(19);
  await expect(box.locator('[aria-pressed="true"]')).toHaveCount(0); // as on a fresh install
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await box.getByRole('button', { name: 'Raccoon1' }).click();
  await expect(page.locator('.wall.real')).toHaveCSS('animation-duration', '1s');
  await expect(box.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.wall.real')).toHaveAttribute('style', /raccoon1-light/);
  await expect(page.locator('.wall').first()).toHaveAttribute('style', /ubuntu-light/); // the old one stays below
  await expect(page.locator('.wall').first()).not.toHaveAttribute('style', /ubuntu-light/); // until the fade is over
  await settings(page).getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('.wall.real')).toHaveAttribute('style', /raccoon1-dark/);
});

test('a chosen wallpaper is there after a reload, on every screen, and Ubuntu\'s own is not loaded', async ({ page }) => {
  await open(page, 'background');
  await settings(page).getByRole('button', { name: 'Big Dipper' }).click();
  await expect(page.locator('.wall.real')).toHaveAttribute('style', /big-dipper/);
  const pictures: string[] = [];
  page.on('request', (r) => r.url().endsWith('.avif') && pictures.push(r.url().split('/').pop()!));
  await login(page);
  await expect(page.locator('.wall.real.show')).toHaveAttribute('style', /big-dipper/);
  await page.getByRole('button', { name: 'Activities' }).click();
  await expect(page.locator('.ws-card').first()).toBeVisible();
  await expect(page.locator('.ov-back')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.lock());
  await expect(page.locator('.lock-bg')).toHaveAttribute('style', /big-dipper/);
  expect(pictures.filter((p) => p.startsWith('ubuntu-'))).toEqual([]);
});

test('while the saved wallpaper still loads, no screen asks for a picture', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ubuntu.settings.v1', JSON.stringify({ wallpaper: 'Vor' })));
  let load = () => {};
  const held = new Promise<void>((done) => (load = done));
  await page.route(/\/_astro\/wallpapers\.[\w-]+\.js$/, (r) => held.then(() => r.continue()));
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname.split('/').pop()!));
  await login(page);
  await page.getByRole('button', { name: 'Activities' }).click();
  await expect(page.locator('.ws-card').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.lock());
  await expect(page.locator('.lock-bg')).toBeVisible();
  load();
  await expect(page.locator('.lock-bg')).toHaveAttribute('style', /vor/);
  expect(asked.filter((f) => f === 'null' || f.startsWith('ubuntu-light'))).toEqual([]);
});

test('if the saved wallpaper cannot load, Ubuntu\'s own shows and the choice is kept', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ubuntu.settings.v1', JSON.stringify({ wallpaper: 'Vor' })));
  await page.route(/\/_astro\/wallpapers\.[\w-]+\.js$/, (r) => r.abort());
  await login(page);
  await expect(page.locator('.wall.real.show')).toHaveAttribute('style', /ubuntu-light/);
  expect((await saved(page)).wallpaper).toBe('Vor');
});

// Every chain was pressed in the real app, which gave these names (gnome-control-center 50.3).
for (const [name, start, chain] of [
  ['up and down walk through the page one control at a time', '', 'right Default, down Dark, down Blue, down Teal, up Blue, up Dark, up Default, up Appearance, up Multitasking'],
  ['left and right stay on their line, then go back to the list', '', 'right Default, right Dark, right Dark, left Default, left Appearance, left Appearance'],
  ['the end of the colours', '', 'right Default, down Dark, down Blue, back Dark, down Blue, right Teal, right Green, down Yellow, right Orange, left Yellow, up Green'],
  ['tab goes row by row', 'system', 'tab Default, tab Dark, tab Blue, tab Teal'],
  ['the header buttons', 'wifi', 'up Wi-Fi, back Main Menu, down Wi-Fi, back Main Menu, back Search'],
] as const) {
  test(`arrow keys as in the real app: ${name}`, async ({ page }) => {
    await open(page, 'background');
    const start0 = start || 'background';
    if (start) await settings(page).locator(`.row[data-id="${start}"]`).focus();
    await expect(settings(page).locator(`.row[data-id="${start0}"]`)).toBeFocused();
    const got: string[] = [];
    for (const step of chain.split(', ')) {
      const key = step.slice(0, step.indexOf(' '));
      await page.keyboard.press(KEYS[key]);
      got.push(`${key} ${await focused(page)}`);
    }
    expect(got.join(', ')).toBe(chain);
  });
}

test('typing searches: arrows move through the results, Enter opens one', async ({ page }) => {
  await open(page, 'background');
  await page.keyboard.type('d');
  const rows = settings(page).locator('.list .rows:not(.main) .row');
  await expect(rows.locator('.name').first()).toHaveText('Date & Time');
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(settings(page).getByPlaceholder('Search settings')).toBeFocused();
  await page.keyboard.type('zzz');
  await expect(settings(page).getByText('No Results Found')).toBeVisible();
  await settings(page).getByPlaceholder('Search settings').fill('timezone');
  await page.keyboard.press('Enter'); // Date & Time is a page of System
  await expect(settings(page).locator('[data-page="system"]')).toBeVisible();
  await expect(settings(page).locator('.row[data-id="system"]')).toBeFocused();
});

test('F10 opens the menu with its first line lit; the shortcuts and About windows', async ({ page }) => {
  await open(page);
  await page.keyboard.press('F10');
  await expect(page.getByRole('menuitem', { name: 'Keyboard Shortcuts' })).toHaveClass(/lit/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Shortcuts' })).toHaveCount(0);
  await page.keyboard.press('F10');
  await page.keyboard.press('ArrowUp'); // from the first line to the last
  await page.keyboard.press('Enter');
  await expect(page.getByText('50.3')).toBeVisible();
});

test('a narrow window shows the list or the page, with nothing of the list over the page', async ({ page }) => {
  await open(page, 'background');
  const b = (await settings(page).boundingBox())!;
  await page.mouse.move(b.x + b.width, b.y + b.height);
  await page.mouse.down();
  await page.mouse.move(b.x + 500, b.y + 600, { steps: 4 });
  await page.mouse.up();
  await expect(settings(page).locator('.app')).toHaveClass(/collapsed/);
  await expect(settings(page).locator('.list')).toHaveCSS('isolation', 'isolate');
  await settings(page).getByRole('button', { name: 'Back' }).click();
  await settings(page).locator('.row[data-id="sound"]').click();
  await expect(settings(page).locator('[data-page="sound"]')).toBeInViewport();
});
