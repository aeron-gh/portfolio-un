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
  await flip(page, 'Overamplification');
  await volume.focus();
  await page.keyboard.press('End');
  expect((await saved(page)).volume).toBe(153);
  await page.locator('.panel .status').click();
  await expect(page.getByRole('dialog', { name: 'System' }).getByRole('slider', { name: 'Volume' })).toHaveAttribute('aria-valuemax', '153');
  await page.keyboard.press('Escape');
  await flip(page, 'Overamplification');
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

test('Sound: Test Speakers plays each side, and the speaker is lit while it does', async ({ page }) => {
  await listen(page);
  await open(page, 'sound');
  await top(page).getByRole('button', { name: 'Test…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Test Speakers' });
  const left = dialog.getByRole('button', { name: 'Front Left' });
  await left.click();
  await expect(left).toHaveClass(/playing/);
  await expect(left).not.toHaveClass(/playing/);
  await dialog.getByRole('button', { name: 'Front Right' }).click();
  expect(await heard(page)).toEqual(['audio-channel-front-left', 'audio-channel-front-right']);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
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
