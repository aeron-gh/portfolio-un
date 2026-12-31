import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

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

test('a visitor opens Settings from the app grid', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, '');
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await page.locator('.app-grid [data-tile="settings"]').click();
  await expect(settings(page).locator('.row.selected')).toHaveText('Wi-Fi');
});

test('the window opens at its real size on Wi-Fi, and remembers the last page', async ({ page }) => {
  await open(page);
  expect(await settings(page).boundingBox()).toMatchObject({ width: 980, height: 640 }); // cc-window.blp
  await expect(settings(page).locator('.row.selected')).toHaveText('Wi-Fi');
  await expect(settings(page).locator('.row [style*="text-x-generic"]')).toHaveCount(0); // what a missing icon turns into
  await settings(page).getByRole('button', { name: 'Sound', exact: true }).click();
  await expect(settings(page).locator('[data-page="sound"]')).toBeVisible();
  await page.reload();
  await login(page);
  await launch(page);
  await expect(settings(page).locator('[data-page="sound"]')).toBeVisible();
});

test('an accent recolours the folders and the Files icon, and nothing else; Orange brings the plain ones back', async ({ page }) => {
  // The picture an <img> really shows, as a file.
  const shown = async (img: Locator) => {
    const url = await img.evaluate((el) => /url\("(.+?)"\)/.exec(getComputedStyle(el).content)?.[1] ?? (el as HTMLImageElement).src);
    return (await (await page.request.get(url)).body()).toString('base64');
  };
  const file = (path: string) => readFileSync(`src/desktop/assets/${path}`).toString('base64');
  const dock = page.getByRole('navigation', { name: 'Dock' });
  const [filesIcon, trash] = ['Files', 'Trash'].map((name) => dock.getByRole('button', { name }).locator('img').first());
  await open(page, 'background');
  await settings(page).getByRole('button', { name: 'Teal', exact: true }).click();
  await expect.poll(() => shown(filesIcon)).toBe(file('accents/teal/48/org.gnome.Nautilus.png'));
  expect(await shown(trash)).toBe(file('icons/places/user-trash.webp'));
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('files'));
  const folder = (name: string) => page.locator('.window[data-app="files"]').getByRole('option', { name, exact: true }).locator('img').first();
  expect(await shown(folder('Projects'))).toBe(file('accents/teal/48/folder.png'));
  expect(await shown(folder('Music'))).toBe(file('accents/teal/48/folder-music.png'));
  await launch(page, 'background');
  await settings(page).getByRole('button', { name: 'Orange', exact: true }).click();
  await expect.poll(() => shown(filesIcon)).toBe(file('icons/apps/org.gnome.Nautilus.webp'));
  expect(await shown(folder('Music'))).not.toBe(file('accents/teal/48/folder-music.png'));
  await settings(page).getByRole('button', { name: 'Warty Brown', exact: true }).click();
  await page.reload(); // the saved accent has its icons at the next start too
  await login(page);
  await expect.poll(() => shown(filesIcon)).toBe(file('accents/brown/48/org.gnome.Nautilus.png'));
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

test('Add Picture… puts a picture on top without choosing it, and the cross takes it away until Undo', async ({ page }) => {
  await open(page, 'background');
  const own = settings(page).getByRole('group', { name: 'Background' }).locator('.own');
  const picture = own.getByRole('button', { name: 'Recent background 1' });
  const files = () => page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('ubuntu.fs.v1') ?? '{}')).filter(([path, node]) => node && path.includes('/backgrounds/')).map(([path]) => path.split('/').pop()));
  await settings(page).getByRole('button', { name: 'Add Picture…' }).click();
  const chooser = page.getByRole('dialog', { name: 'Select Picture' });
  await chooser.locator('[data-path="/home/ubuntu/Pictures/abhishek.avif"]').click();
  await chooser.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(picture).toHaveAttribute('aria-pressed', 'false');
  expect(await files()).toEqual([expect.stringMatching(/^\d{4}(-\d\d){5}-abhishek\.avif$/)]);
  await picture.click();
  await expect(page.locator('.wall.real')).toHaveAttribute('style', /avatar/);
  await login(page);
  await expect(page.locator('.wall.real.show')).toHaveAttribute('style', /avatar/);
  await launch(page, 'background');
  await expect(picture).toHaveAttribute('aria-pressed', 'true');
  await own.getByRole('button', { name: 'Remove Background' }).click();
  await expect(own).toHaveCount(0);
  await settings(page).getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(picture).toBeVisible();
  expect(await files()).toHaveLength(1);
  await own.getByRole('button', { name: 'Remove Background' }).click();
  await settings(page).getByRole('button', { name: 'Dismiss' }).click();
  await expect(own).toHaveCount(0);
  expect(await files()).toEqual([]);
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

test("a picture of one's own waits for the file system to start", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ubuntu.settings.v1', JSON.stringify({ wallpaper: '/home/ubuntu/Pictures/abhishek.avif' })));
  const loaded = page.waitForResponse(/\/_astro\/wallpapers\.[\w-]+\.js$/);
  await page.route(/\/_astro\/client\.svelte\.[\w-]+\.js$/, async (r) => { await loaded; await page.waitForTimeout(300); await r.continue(); });
  await login(page);
  await expect(page.locator('.wall.real.show')).toHaveAttribute('style', /avatar/);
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
  await expect(settings(page).locator('[data-page="system"]').getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(settings(page).locator('.row[data-id="system"]')).toBeFocused(); // the inner page does not take the focus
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

const prefs = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1') ?? '{}'));
/** A control of the page on top: a page pushed over another one makes it inert. */
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const flip = (page: Page, name: string, nth = 0) => top(page).getByRole('switch', { name }).nth(nth).click();

test('Power: the mode is Quick Settings\' own, and the percentage shows beside the top bar\'s battery', async ({ page }) => {
  await open(page, 'power');
  await expect(top(page).getByRole('radio', { name: 'Balanced' })).toBeChecked();
  await top(page).getByRole('radio', { name: 'Performance' }).click();
  expect(await saved(page)).toMatchObject({ powerMode: 'performance', lastPowerMode: 'performance' });
  await expect(page.locator('.panel .percentage')).toHaveCount(0);
  await flip(page, 'Show Battery Percentage');
  await expect(page.locator('.panel .percentage')).toHaveText(/^\d+%$/);
  await top(page).getByRole('button', { name: /^Power Button Behavior/ }).click();
  await page.getByRole('option', { name: 'Suspend' }).click();
  expect((await prefs(page)).powerButton).toBe('suspend');
  await page.reload();
  await login(page);
  await expect(page.locator('.panel .percentage')).toBeVisible();
});

test('Power Saving: a delay waits for its switch, and the note stays until both suspend switches are on', async ({ page }) => {
  await open(page, 'power');
  await top(page).getByRole('tab', { name: 'Power Saving' }).click();
  const delays = top(page).getByRole('button', { name: /^Delay/ });
  await expect(delays.nth(0)).toHaveText(/5 minutes/);
  await expect(delays.nth(2)).toHaveText(/1 hour/);
  await expect(delays.nth(0)).toBeEnabled();
  await expect(delays.nth(2)).toBeDisabled();
  await flip(page, 'Automatic Screen Blank');
  await expect(delays.nth(0)).toBeDisabled();
  const note = top(page).getByText('Disabling automatic suspend will result in higher power consumption.');
  await expect(note).toBeVisible();
  await flip(page, 'When Plugged In');
  await expect(note).toHaveCount(0);
  await flip(page, 'On Battery Power');
  await expect(note).toBeVisible();
  expect(await prefs(page)).toMatchObject({ blank: false, suspendOnAc: true, suspendOnBattery: false });
});

test('a narrow Power page has its two views at the bottom', async ({ page }) => {
  await open(page, 'power');
  const tab = top(page).getByRole('tab', { name: 'General' });
  const y = async () => (await tab.boundingBox())!.y - (await settings(page).boundingBox())!.y;
  await expect(tab).toBeVisible();
  expect(await y()).toBeLessThan(47);
  const box = (await settings(page).boundingBox())!;
  await page.mouse.move(box.x + box.width + 2, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 380, box.y + 300, { steps: 8 });
  await page.mouse.up();
  await expect.poll(y).toBeGreaterThan(500);
});

test('Notifications: an app\'s page slides in, its switches follow each other, and going back gives the row its focus', async ({ page }) => {
  await open(page, 'notifications');
  const files = top(page).getByRole('button', { name: /^Files/ });
  await files.click();
  await expect(top(page).getByText('Show in notifications list')).toBeVisible();
  expect(await focused(page)).toBe('Back');
  const banners = top(page).getByRole('switch', { name: 'Show Banners' });
  const content = top(page).getByRole('switch', { name: 'Show Content' });
  await expect(content.nth(0)).toBeEnabled();
  await banners.nth(0).click();
  await expect(content.nth(0)).toBeDisabled();
  await flip(page, 'Notifications');
  for (const s of [banners.nth(0), banners.nth(1), content.nth(1)]) await expect(s).toBeDisabled();
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(files).toHaveText(/Off/);
  await expect(files).toBeFocused();
  expect((await prefs(page)).apps).toEqual({ 'org-gnome-nautilus/show-banners': false, 'org-gnome-nautilus/enable': false });
});

test('Notifications: Do Not Disturb is the shell\'s, and turns the banner switches of every app off', async ({ page }) => {
  await open(page, 'notifications');
  await flip(page, 'Do Not Disturb');
  expect((await saved(page)).dnd).toBe(true);
  await top(page).getByRole('button', { name: /^Files/ }).click();
  const banners = top(page).getByRole('switch', { name: 'Show Banners' });
  await expect(banners.nth(0)).toBeDisabled();
  await expect(banners.nth(0)).not.toBeChecked();
  await expect(banners.nth(1)).toBeEnabled();
});

test('Displays: another orientation or scale cannot be applied, and Cancel or Escape goes back', async ({ page }) => {
  await open(page, 'display');
  const turn = top(page).getByRole('button', { name: /^Orientation/ });
  await expect(top(page).getByText(/^\d+\u2005×\u2005\d+/)).toBeVisible();
  for (const undo of [() => top(page).getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape')]) {
    await turn.click();
    await page.getByRole('option', { name: 'Portrait Left' }).click();
    await expect(top(page).getByText('Changes Cannot be Applied')).toBeVisible();
    await expect(top(page).getByRole('button', { name: 'Apply' })).toBeDisabled();
    await expect(top(page).getByRole('button', { name: 'Close' })).toHaveCount(0);
    await undo();
    await expect(turn).toHaveText(/Landscape/);
    await expect(top(page).getByRole('button', { name: 'Close' })).toBeVisible();
  }
});

test('Night Light: nothing changes by day, and a moved temperature shows for five seconds', async ({ page }) => {
  await page.clock.install({ time: '2026-12-14T12:00:00' });
  await open(page, 'display');
  await top(page).getByRole('button', { name: /^Night Light/ }).click();
  const heat = top(page).getByRole('slider', { name: 'Color Temperature' });
  await expect(heat).toHaveAttribute('aria-disabled', 'true');
  await flip(page, 'Night Light');
  await page.clock.runFor(6000);
  const layer = page.locator('.night-light');
  await expect(layer).toHaveCount(0);
  await heat.focus();
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(1000);
  await expect(layer).not.toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.clock.runFor(5000);
  await expect(layer).toHaveCount(0, { timeout: 8000 }); // the way back takes five real seconds
});

test('Night Light: the hours go round, and typed minutes count', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ubuntu.settings.v1', JSON.stringify({ clock24: true, nightLight: true, ...JSON.parse(localStorage.getItem('ubuntu.settings.v1') ?? '{}') })));
  await open(page, 'display');
  await top(page).getByRole('button', { name: /^Night Light/ }).click();
  const hour = top(page).getByRole('spinbutton', { name: 'To, Hour' });
  await hour.focus();
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown'); // 6 to 23
  expect((await prefs(page)).nightTo).toBe(23);
  const minute = top(page).getByRole('spinbutton', { name: 'To, Minute' });
  await minute.fill('45');
  await page.keyboard.press('Enter');
  expect((await prefs(page)).nightTo).toBe(23.75);
  await expect(minute).toHaveValue('45');
});

test('Night Light: a 12-hour clock has a button for AM and PM', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ubuntu.settings.v1', JSON.stringify({ clock24: false, nightLight: true })));
  await open(page, 'display');
  await top(page).getByRole('button', { name: /^Night Light/ }).click();
  await expect(top(page).getByRole('spinbutton', { name: 'From, Hour' })).toHaveValue('8');
  await top(page).getByRole('button', { name: 'PM', exact: true }).click();
  await expect(top(page).getByRole('button', { name: 'AM', exact: true })).toHaveCount(2);
  expect((await prefs(page)).nightFrom).toBe(8);
  await top(page).getByRole('spinbutton', { name: 'To, Hour' }).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp'); // 6 AM to 12 PM
  expect((await prefs(page)).nightTo).toBe(12);
});

test('Sound: the volume is the shell\'s, and Overamplification lets it go over 100%', async ({ page }) => {
  await open(page, 'sound');
  const volume = top(page).getByRole('slider', { name: 'Volume' });
  await volume.focus();
  await page.keyboard.press('PageUp');
  expect((await saved(page)).volume).toBe(80);
  await page.keyboard.press('End');
  expect((await saved(page)).volume).toBe(100);
  await top(page).getByRole('button', { name: 'Mute' }).click();
  expect(await saved(page)).toMatchObject({ volume: 100, muted: true });
  await expect(volume).toHaveAttribute('aria-valuetext', '0%');
  await top(page).getByRole('button', { name: 'Unmute' }).click();
  const amplify = top(page).getByRole('switch', { name: 'Overamplification' });
  await amplify.click(); // the row itself does nothing (activatable: false)
  await expect(amplify).not.toBeChecked();
  await amplify.locator('.switch').click();
  await volume.focus();
  await page.keyboard.press('End');
  expect((await saved(page)).volume).toBe(153);
  await page.locator('.panel .status').click();
  await expect(page.getByRole('dialog', { name: 'System' }).getByRole('slider', { name: 'Volume' })).toHaveAttribute('aria-valuemax', '153');
  await page.keyboard.press('Escape');
  await amplify.locator('.switch').click();
  expect((await saved(page)).volume).toBe(100);
});

/** The names of the sound files the page plays. */
const listen = (page: Page) => page.addInitScript(() => {
  const heard: string[] = ((window as unknown as { heard: string[] }).heard = []);
  HTMLMediaElement.prototype.play = function () { heard.push(this.src.replace(/^.*\/|\..*$/g, '')); setTimeout(() => this.dispatchEvent(new Event('ended')), 300); return Promise.resolve(); };
});
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard);

test('Sound: a chosen alert sound plays, and None is silent', async ({ page }) => {
  await listen(page);
  await open(page, 'sound');
  const row = top(page).getByRole('button', { name: /^Alert Sound/ });
  await expect(row).toHaveText(/Default/);
  await row.click();
  await top(page).getByRole('radio', { name: 'Swing' }).click();
  await top(page).getByRole('radio', { name: 'None' }).click();
  expect(await heard(page)).toEqual(['swing']);
  await page.keyboard.press('Escape');
  await expect(row).toHaveText(/None/);
  await expect(row).toBeFocused();
});

test('Sound: Volume Levels sets how loud the system sounds are, apart from the main volume', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { (window as unknown as { loud: number }).loud = this.volume; return Promise.resolve(); };
  });
  await open(page, 'sound');
  const main = await top(page).getByRole('slider', { name: 'Volume' }).getAttribute('aria-valuenow');
  await top(page).getByRole('button', { name: 'Volume Levels' }).click();
  await expect(top(page).getByText('System Sounds')).toBeVisible();
  const own = top(page).getByRole('slider', { name: 'Volume' });
  await expect(own).toHaveAttribute('aria-valuetext', '100%');
  await own.press('Home');
  await expect(own).toHaveAttribute('aria-valuetext', '0%');
  await top(page).getByRole('button', { name: 'Mute' }).click();
  await expect(own).toHaveAttribute('aria-valuetext', '25%');
  await page.keyboard.press('Escape');
  await expect(top(page).getByRole('slider', { name: 'Volume' })).toHaveAttribute('aria-valuenow', main!);
  await top(page).getByRole('button', { name: /^Alert Sound/ }).click();
  await top(page).getByRole('radio', { name: 'Swing' }).click();
  expect(await page.evaluate(() => (window as unknown as { loud: number }).loud)).toBeCloseTo(0.25 * Number(main), 5);
});

test('Sound: Test Speakers plays each side, and the speaker is lit while it does', async ({ page }) => {
  await listen(page);
  await open(page, 'sound');
  await top(page).getByRole('button', { name: 'Test…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Test Speakers' });
  const left = dialog.getByRole('button', { name: 'Front Left' });
  await expect(left).toBeFocused();
  await left.click();
  await expect(left).toHaveClass(/playing/);
  await expect(left).not.toHaveClass(/playing/);
  await dialog.getByRole('button', { name: 'Front Right' }).click();
  expect(await heard(page)).toEqual(['audio-channel-front-left', 'audio-channel-front-right']);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('Wi-Fi: its switch, airplane mode, and the rows that need the radio', async ({ page }) => {
  await open(page, 'wifi');
  const wifi = top(page).getByRole('switch', { name: 'Wi-Fi' });
  const airplane = top(page).getByRole('switch', { name: 'Airplane Mode' });
  const hidden = top(page).getByRole('button', { name: 'Connect to Hidden Network…' });
  const hotspot = top(page).getByRole('button', { name: 'Turn On Wi-Fi Hotspot…' });
  await expect(top(page).locator('.headerbar')).toContainText('Connected');
  await expect(top(page).getByRole('button', { name: 'Home' })).toBeVisible();
  await wifi.click();
  await expect(top(page).getByText('Wi-Fi Off')).toBeVisible();
  await expect(top(page).locator('.headerbar')).toContainText('Unavailable');
  await expect(hidden).toBeDisabled();
  await expect(hotspot).toBeDisabled();
  await expect(top(page).getByRole('button', { name: 'Saved Networks' })).toBeEnabled();
  await airplane.click();
  await expect(top(page).getByText('Airplane Mode On')).toBeVisible();
  expect(await saved(page)).toMatchObject({ airplane: true, wifi: false, bluetooth: false });
  await wifi.click(); // turning the radio on ends airplane mode
  await expect(airplane).not.toBeChecked();
  await expect(hidden).toBeEnabled();
  await expect(top(page).getByText('Visible Networks')).toBeVisible();
});

test('Wi-Fi: Share Network shows the code and the password', async ({ page }) => {
  await open(page, 'wifi');
  await top(page).getByRole('button', { name: 'Share Network' }).press('Enter');
  const share = page.getByRole('dialog', { name: 'Share Network' });
  await expect(share).toContainText('Scan to Connect');
  await expect(share).toContainText('welcome-to-ubuntu');
  // 29 squares of 6px, and 12px of white around them.
  expect(await share.getByRole('img', { name: 'QR Code' }).boundingBox()).toMatchObject({ width: 217, height: 217 });
  await page.keyboard.press('Escape');
  await expect(share).toHaveCount(0);
  await expect(top(page).getByRole('button', { name: 'Share Network' })).toBeFocused();
});

test('Wi-Fi: a saved network can be forgotten, and Undo brings it back', async ({ page }) => {
  await open(page, 'wifi');
  await top(page).getByRole('button', { name: 'Saved Networks' }).click();
  const list = page.getByRole('dialog', { name: 'Saved Wi-Fi Networks' });
  await list.getByRole('button', { name: 'Forget Network' }).click();
  await expect(list).toContainText('No Saved Networks');
  await expect(list.getByRole('status')).toContainText('Network deleted');
  await list.getByRole('button', { name: 'Undo' }).click();
  await expect(list.getByRole('status')).toHaveCount(0);
  await list.getByRole('button', { name: 'Forget Network' }).click();
  await page.keyboard.press('Escape'); // no Undo this time
  await expect(list).toHaveCount(0);
  await expect(top(page).getByRole('button', { name: 'Home' })).toBeVisible();
  await expect(top(page).getByText('Connected')).toHaveCount(0);
});

/** One of the windows attached to the Wi-Fi page. */
async function attached(page: Page, button: string, name: string) {
  await top(page).getByRole('button', { name: button }).click();
  const win = page.locator(name);
  await expect(win).toBeVisible();
  return win;
}

test('Wi-Fi: Network Options changes the network on Apply only, and Apply waits for right values', async ({ page }) => {
  await open(page, 'wifi');
  let editor = await attached(page, 'Network Options', '.editor');
  expect(await editor.boundingBox()).toMatchObject({ width: 754, height: 654 }); // as measured
  const apply = page.getByRole('button', { name: 'Apply' });
  await editor.getByRole('tab', { name: 'IPv4' }).click();
  await expect(apply).toBeEnabled();
  await editor.getByRole('radio', { name: 'Manual' }).click();
  await expect(apply).toBeDisabled(); // there is no address yet
  await expect(apply).toHaveAttribute('title', 'Invalid setting IPv4');
  await editor.getByLabel('Address', { exact: true }).first().fill('10.0.0.2');
  await expect(editor.getByRole('button', { name: 'Delete Address' })).toHaveCount(2); // a new empty row
  await expect(apply).toBeEnabled(); // NetworkManager takes an address without a netmask
  await editor.getByLabel('Netmask').first().fill('33');
  await expect(apply).toBeDisabled();
  await editor.getByLabel('Netmask').first().fill('255.255.255.0');
  await expect(apply).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);

  editor = await attached(page, 'Network Options', '.editor');
  await editor.getByRole('tab', { name: 'IPv4' }).click();
  await expect(editor.getByRole('radio', { name: 'Automatic (DHCP)' })).toBeChecked(); // Escape kept nothing
  const dns = editor.getByLabel('DNS server address(es)');
  await dns.fill('1.1.1.1');
  await expect(editor.getByTitle('Automatic DNS is enabled. Did you intend to disable Automatic DNS?')).toBeVisible();
  await expect(apply).toBeEnabled(); // only a warning
  await editor.getByRole('switch', { name: 'Automatic DNS' }).click();
  await dns.fill('1.1');
  await expect(apply).toBeDisabled();
  await dns.fill('1.1.1.1');
  await apply.click();
  await expect(editor).toHaveCount(0);

  editor = await attached(page, 'Network Options', '.editor');
  await editor.getByRole('tab', { name: 'IPv4' }).click();
  await expect(dns).toHaveValue('1.1.1.1');
  await expect(editor.getByRole('switch', { name: 'Automatic DNS' })).not.toBeChecked();
});

test('Wi-Fi: the Security page has the fields of each kind, and a password can be asked for every time', async ({ page }) => {
  await open(page, 'wifi');
  const editor = await attached(page, 'Network Options', '.editor');
  const apply = page.getByRole('button', { name: 'Apply' });
  await editor.getByRole('tab', { name: 'Security' }).click();
  const password = editor.getByLabel('Password', { exact: true });
  await expect(password).toHaveValue('welcome-to-ubuntu');
  await expect(password).toHaveClass(/dots/);
  await editor.getByRole('checkbox', { name: 'Show password' }).click();
  await expect(password).not.toHaveClass(/dots/);
  await password.fill('short');
  await expect(apply).toBeDisabled();
  await editor.getByRole('button', { name: 'Store the password for all users' }).click();
  await page.getByRole('radio', { name: 'Ask for this password every time' }).click();
  await expect(password).toHaveValue('');
  await expect(apply).toBeEnabled();
  await editor.getByRole('button', { name: 'Security' }).click();
  await page.getByRole('menuitem', { name: 'WPA & WPA2 Enterprise' }).click();
  await expect(editor.getByRole('button', { name: 'Authentication' })).toHaveText('TLS');
  await expect(apply).toBeDisabled();
});

test('Wi-Fi: Forget Connection asks first, and the network can be joined again', async ({ page }) => {
  await open(page, 'wifi');
  const editor = await attached(page, 'Network Options', '.editor');
  const question = page.getByRole('alertdialog', { name: 'Forget Connection?' });
  await editor.getByRole('button', { name: 'Forget Connection…' }).click();
  expect((await question.boundingBox())!.width).toBe(372); // as measured
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  await expect(editor).toBeVisible();
  await editor.getByRole('button', { name: 'Forget Connection…' }).click();
  await question.getByRole('button', { name: 'Forget' }).click();
  await expect(editor).toHaveCount(0);
  await expect(top(page).getByText('Connected')).toHaveCount(0);
  await expect(top(page).getByRole('button', { name: 'Network Options' })).toHaveCount(0);
  await top(page).getByRole('button', { name: 'Home' }).click();
  await expect(top(page).getByText('Connected')).toHaveCount(2); // the row and the header
});

test('Wi-Fi: a hidden network needs a name and a password, and the window grows with its fields', async ({ page }) => {
  await open(page, 'wifi');
  const hidden = await attached(page, 'Connect to Hidden Network…', '.hidden-network');
  const size = async () => { const { width, height } = (await hidden.boundingBox())!; return [width, height]; };
  const connect = hidden.getByRole('button', { name: 'Connect' });
  const choose = async (list: string, option: string) => {
    await hidden.getByRole('button', { name: list }).click();
    await page.getByRole('menuitem', { name: option, exact: true }).click();
  };
  expect(await size()).toEqual([488, 296]); // the sizes are measured
  await expect(connect).toBeDisabled();
  await hidden.getByLabel('Network name').fill('cafe');
  await expect(connect).toBeEnabled();
  await choose('Wi-Fi security', 'WPA & WPA2 Personal');
  await expect.poll(size).toEqual([488, 364]);
  await expect(connect).toBeDisabled();
  await hidden.getByLabel('Password', { exact: true }).fill('12345678');
  await expect(connect).toBeEnabled();
  await choose('Wi-Fi security', 'WPA & WPA2 Enterprise');
  await expect.poll(size).toEqual([501, 770]);
  await choose('Authentication', 'LEAP');
  await expect.poll(size).toEqual([491, 462]);
  await choose('Wi-Fi security', 'None');
  await expect.poll(size).toEqual([488, 296]);
  await connect.click();
  await expect(hidden).toHaveCount(0);
});

test('Wi-Fi: the hotspot window says what is wrong, and its icon makes a password', async ({ page }) => {
  await open(page, 'wifi');
  const hotspot = await attached(page, 'Turn On Wi-Fi Hotspot…', '.hotspot');
  const turnOn = hotspot.getByRole('button', { name: 'Turn On' });
  const password = hotspot.getByLabel('Password', { exact: true });
  await expect(turnOn).toBeEnabled(); // no password: one is made for you
  await password.fill('ab');
  await expect(hotspot.getByText('Must have a minimum of 8 characters')).toBeVisible();
  await expect(turnOn).toBeDisabled();
  await hotspot.getByRole('button', { name: 'Generate Random Password' }).click();
  await expect(password).toHaveValue(/^[A-Za-z0-9]{8}$/);
  await expect(turnOn).toBeEnabled();
  await hotspot.getByLabel('Network Name').fill('');
  await expect(hotspot.getByText('Network name cannot be empty')).toBeVisible();
  await expect(turnOn).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(hotspot).toHaveCount(0);
});

test('Bluetooth: its switch, airplane mode, and the link to Downloads', async ({ page }) => {
  await open(page, 'bluetooth');
  const enable = top(page).getByRole('switch', { name: 'Enable' });
  await expect(top(page).getByText('Searching for devices…')).toBeVisible();
  await enable.click();
  await expect(top(page).getByText('Bluetooth Turned Off')).toBeVisible();
  expect((await saved(page)).bluetooth).toBe(false);
  await page.locator('.panel .status').click();
  await page.getByRole('dialog', { name: 'System' }).getByRole('switch', { name: 'Airplane Mode' }).click();
  await page.keyboard.press('Escape');
  await expect(enable).toBeDisabled();
  await top(page).getByRole('button', { name: 'Turn Off Airplane Mode' }).click();
  await expect(enable).toBeChecked();
  expect(await saved(page)).toMatchObject({ airplane: false, wifi: true, bluetooth: true });
  await top(page).getByRole('button', { name: 'Downloads' }).click();
  await expect(page.locator('.window[data-app="files"]')).toBeVisible();
});

test('Multitasking: the number of workspaces counts only when it is fixed, and one workspace turns two groups off', async ({ page }) => {
  await open(page, 'multitasking');
  const panel = top(page);
  const number = panel.getByRole('spinbutton', { name: 'Number of Workspaces' });
  await expect(number).toHaveValue('4');
  await expect(number).toBeDisabled();
  await panel.getByRole('radio', { name: 'Fixed Number of Workspaces' }).click();
  await expect(number).toBeEnabled();
  await number.fill('99');
  await number.press('Enter');
  await expect(number).toHaveValue('36'); // Mutter's limit
  await number.press('ArrowUp');
  await expect(number).toHaveValue('36');
  await number.fill('2');
  await number.press('Enter');
  const current = panel.getByRole('radio', { name: 'Include apps from the current workspace only' });
  await expect(current).toBeEnabled();
  await number.press('ArrowDown');
  await number.press('ArrowDown');
  await expect(number).toHaveValue('1');
  await expect(current).toBeDisabled();
  await expect(panel.getByRole('radio', { name: 'Workspaces on all displays' })).toBeDisabled();
  await expect(panel.getByRole('radio', { name: 'Include apps from each monitor only' })).toBeEnabled();
  await panel.getByRole('radio', { name: 'Dynamic Workspaces' }).click();
  await expect(current).toBeEnabled();
});

test('Multitasking: a row with a picture is as high as the real one, and a click on the picture turns it on', async ({ page }) => {
  await open(page, 'multitasking');
  const corner = top(page).getByRole('switch', { name: 'Hot Corner' });
  const box = (await corner.boundingBox())!;
  expect([box.width, box.height]).toEqual([558, 232]); // as measured
  await expect(corner).toHaveAttribute('aria-checked', 'false');
  await corner.click({ position: { x: 279, y: 140 } });
  await expect(corner).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1')!).hotCorner)).toBe(true);
});

test('Ubuntu Desktop: the icon size goes in steps of two from 16 to 64, and Enhanced Tiling turns its rows off', async ({ page }) => {
  await open(page, 'ubuntu');
  const panel = top(page);
  const size = panel.getByRole('slider', { name: 'Icon Size' });
  await expect(size).toHaveAttribute('aria-valuetext', '48');
  await size.focus();
  await page.keyboard.press('ArrowRight');
  await expect(size).toHaveAttribute('aria-valuetext', '50'); // the slider holds half of it
  await page.keyboard.press('End');
  await expect(size).toHaveAttribute('aria-valuetext', '64');
  await page.keyboard.press('Home');
  await expect(size).toHaveAttribute('aria-valuetext', '16');
  const popup = panel.getByRole('switch', { name: 'Tiling Popup' });
  await expect(popup).toBeEnabled();
  await panel.getByRole('switch', { name: 'Enhanced Tiling' }).click();
  await expect(popup).toBeDisabled();
  await expect(popup).toHaveAttribute('aria-checked', 'true'); // it keeps its value
});

test('Ubuntu Desktop: a choice from a list is saved', async ({ page }) => {
  await open(page, 'ubuntu');
  await top(page).getByRole('button', { name: 'Position on Screen' }).click();
  const list = page.getByRole('listbox', { name: 'Position on Screen' });
  await expect(list.getByRole('option')).toHaveText(['Left', 'Bottom', 'Right']);
  await list.getByRole('option', { name: 'Bottom' }).click();
  await expect(top(page).getByRole('button', { name: 'Position on Screen' })).toContainText('Bottom');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1')!).dockSide)).toBe('bottom');
});

test('Ubuntu Desktop: Configure Dock Behavior is a window attached to Settings, and its two boxes follow the first switch', async ({ page }) => {
  await open(page, 'ubuntu');
  await top(page).getByRole('button', { name: 'Configure Dock Behavior' }).click();
  const dock = page.getByRole('dialog', { name: 'Dock', exact: true });
  await expect(dock).toBeVisible();
  expect(await dock.boundingBox()).toMatchObject({ width: 386, height: 314 }); // as measured
  const unmounted = dock.getByRole('checkbox', { name: 'Include Unmounted Volumes' });
  await unmounted.click();
  await expect(unmounted).toHaveAttribute('aria-checked', 'false');
  await dock.getByRole('switch', { name: 'Show Volumes and Devices' }).click();
  await expect(unmounted).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveCount(0);
  await expect(top(page)).toBeVisible();
});
