import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Note = { app: string; appName: string; icon: string; title: string; body: string };
type Hooks = { ubuntu: { notify: (n: Note) => string; launch: (app: string, args?: unknown) => Promise<string> }; played: string[] };
const banner = (page: Page) => page.locator('.notification-banner');
const dark = (page: Page) => page.locator('.break');
const grey = (page: Page) => page.locator('.grey');
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
const menu = (page: Page) => page.getByRole('dialog', { name: 'Date and time' });
const counted = (page: Page) => page.evaluate(() => localStorage.getItem('ubuntu.day-use.v1'));
const played = (page: Page) => page.evaluate(() => (window as unknown as Hooks).played.length);

/** Logged in at 09:00 with the clock standing still, and with these reminders on since then. */
async function session(page: Page, prefs: object) {
  await page.clock.install({ time: new Date('2026-12-26T08:59:00') });
  await page.addInitScript((prefs) => {
    localStorage.setItem('ubuntu.prefs.v1', JSON.stringify(prefs));
    const w = window as unknown as Hooks;
    w.played = [];
    HTMLMediaElement.prototype.play = async function () { w.played.push(this.src); };
  }, prefs);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await expect(page.locator('.gdm-password, input[type="password"]').first()).toBeVisible();
  await page.clock.pauseAt(new Date('2026-12-26T09:00:00'));
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  if (Object.values(prefs).includes(true)) await expect.poll(() => counted(page)).not.toBeNull(); // the part that counts is there
  await page.clock.runFor(100);
}
let x = 300;
const touch = (page: Page) => page.mouse.move((x = x === 300 ? 310 : 300), 600);
/** Somebody is there all the time: a jump counts as a pause of 10 seconds, and under 5 minutes it does not lock. */
async function busy(page: Page, seconds: number) {
  for (let left = seconds; left > 0; left -= 240) {
    await page.clock.fastForward(Math.min(left, 240) * 1000);
    await touch(page);
  }
}

/** The same without a pause: once a break is due, one of 10 seconds changes what is said. */
async function working(page: Page, seconds: number) {
  for (let left = seconds; left > 0; left -= 5) {
    await touch(page);
    await page.clock.runFor(Math.min(left, 5) * 1000);
  }
}

test('a movement break: soon, due at the second even while the mouse moves, taken, over with a sound', async ({ page }) => {
  await session(page, { movementBreaks: true });
  await busy(page, 1675);
  await expect(banner(page)).toHaveCount(0);
  await page.clock.runFor(5100);
  await expect(banner(page)).toContainText('Movement Break Soon');
  await expect(banner(page)).toContainText('It will be time for a break in 1 minute');
  await expect(banner(page).getByRole('button', { name: 'Delay', exact: true })).toHaveCount(0); // closed until the pointer is on it
  await banner(page).hover();
  await expect(banner(page).locator('.buttons button')).toHaveText(['Delay', 'Skip']);
  await busy(page, 110);
  for (let s = 0; s < 12; s++) {
    await touch(page);
    await page.clock.runFor(1000); // a touch falls on the second it is due
  }
  await expect(banner(page)).toContainText('Time for a Movement Break');
  await expect(banner(page)).toContainText('Take a break from the device and move around for 5 minutes');
  await banner(page).hover();
  await expect(banner(page).locator('.buttons button')).toHaveText(['Delay', 'Take']);
  await expect(dark(page)).toHaveCount(0);
  await banner(page).getByRole('button', { name: 'Take', exact: true }).click();
  await expect(dark(page)).toHaveCSS('opacity', '0.4');
  await expect(banner(page)).toHaveCount(0);
  await page.clock.runFor(11_000);
  await expect(banner(page)).toContainText('Movement Break in Progress');
  await expect(banner(page)).toContainText('Continue moving around for 4 minutes');
  expect(await played(page)).toBe(0);
  await page.clock.runFor(5 * 60_000);
  await expect(dark(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
  expect(await played(page)).toBe(1);
});

test('an eyesight break: Delay asks again in 3 minutes, the x skips it, a click opens Wellbeing', async ({ page }) => {
  await session(page, { eyesightBreaks: true });
  await busy(page, 1195);
  await page.clock.runFor(5500);
  await expect(banner(page)).toContainText('Look at least 6 meters away for at least 20 seconds');
  await banner(page).hover();
  await banner(page).getByRole('button', { name: 'Delay', exact: true }).click();
  await expect(banner(page)).toHaveCount(0);
  await busy(page, 173);
  await expect(banner(page)).toHaveCount(0);
  await page.clock.runFor(7500);
  await expect(banner(page)).toContainText('Time for an Eyesight Break');
  await working(page, 61);
  await expect(banner(page)).toContainText('Break Overdue');
  await expect(banner(page)).toContainText('You were due to take a break 1 minute ago');
  await banner(page).getByRole('button', { name: 'Close' }).click();
  await expect(banner(page)).toHaveCount(0);
  await busy(page, 1195);
  await expect(banner(page)).toHaveCount(0); // counted from the skip
  await page.mouse.move(640, 70);
  await page.clock.runFor(6000);
  await expect(banner(page)).toContainText('Time for an Eyesight Break');
  await page.mouse.move(650, 72);
  await expect(banner(page).locator('.buttons')).toHaveCount(0); // it came up under the pointer
  await banner(page).locator('.box').click();
  await expect(settings(page)).toContainText('Eyesight Reminders');
  await expect(banner(page)).toContainText('Time for an Eyesight Break'); // it stays for its buttons
});

test('messages: one waits for somebody to be there; by key the date menu starts on the newest, and no banner covers it', async ({ page }) => {
  await session(page, { eyesightBreaks: true });
  const say = (title: string) => page.evaluate((title) => (window as unknown as Hooks).ubuntu.notify({ app: 'files', appName: 'Files', icon: 'cog-wheel-symbolic', title, body: 'Body' }), title);
  await page.clock.runFor(2000);
  await say('Nobody here');
  await banner(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); // its 4 seconds start now
  await page.clock.runFor(7000);
  await expect(banner(page)).toContainText('Nobody here');
  await touch(page);
  await page.clock.runFor(1900);
  await expect(banner(page)).toContainText('Nobody here');
  await page.clock.runFor(200);
  await expect(banner(page)).toHaveCount(0);
  await page.keyboard.press('Meta+v');
  await expect(menu(page).locator('.message .box')).toBeFocused();
  await say('Second');
  await expect(menu(page)).toContainText('Second');
  await expect(banner(page)).toHaveCount(0);
  await page.keyboard.press('Meta+v');
  await expect(menu(page)).toHaveCount(0);
  await page.clock.runFor(500);
  await expect(banner(page)).toHaveCount(0);
});

test('the daily limit: told 10 minutes before and when it is over, also after a new login, until 3 at night', async ({ page }) => {
  await session(page, { dailyLimit: true, dailyLimitLength: 60 });
  await busy(page, 48 * 60);
  await expect(banner(page)).toHaveCount(0);
  await working(page, 61);
  await expect(banner(page)).toContainText('Screen Time Limit in 10 Minutes');
  await expect(banner(page)).toContainText('Your screen time limit is approaching');
  await banner(page).locator('.box').click();
  await expect(settings(page).getByRole('switch', { name: 'Grayscale' })).toBeChecked();
  await busy(page, 9 * 60);
  await expect(banner(page)).toHaveCount(0);
  await expect(grey(page)).toHaveCount(0);
  await working(page, 61);
  await expect(banner(page)).toContainText('Screen Time Limit Reached');
  await expect(banner(page)).toContainText('It’s time to stop using the device');
  await expect(grey(page)).toHaveCSS('mix-blend-mode', 'saturation');
  await settings(page).getByRole('switch', { name: 'Grayscale' }).click();
  await expect(grey(page)).toHaveCount(0);
  await settings(page).getByRole('switch', { name: 'Grayscale' }).click();
  await expect(grey(page)).toHaveCount(1);
  await page.evaluate(() => localStorage.removeItem('ubuntu.prefs.v1')); // the page's script writes them again
  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(banner(page)).toContainText('Screen Time Limit Reached');
  await expect(grey(page)).toHaveCount(1);
  await page.clock.fastForward('18:00:00');
  await expect(grey(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
});

test('a limit under what was used already is over at once, and more time takes the grey away', async ({ page }) => {
  await session(page, { dailyLimitLength: 15 });
  await busy(page, 20 * 60);
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'wellbeing' }));
  await settings(page).getByRole('switch', { name: 'Screen Time Limit' }).click();
  await expect(banner(page)).toContainText('Screen Time Limit Reached');
  await expect(grey(page)).toHaveCount(1);
  await settings(page).locator('button.adw-row').filter({ hasText: 'Daily Limit' }).click();
  await page.getByRole('dialog', { name: 'Daily Limit' }).getByRole('button', { name: 'Increment Hour' }).click();
  await expect(grey(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
  await page.getByRole('dialog', { name: 'Daily Limit' }).getByRole('button', { name: 'Decrement Hour' }).click();
  await expect(grey(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await settings(page).getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Disable Screen Time' }).click();
  await expect(grey(page)).toHaveCount(0);
  expect(await counted(page)).toBeNull();
});
