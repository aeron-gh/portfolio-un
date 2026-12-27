import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { lock: () => void; notify: (n: object) => void } };
const lock = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.lock());
const notify = (page: Page, appName: string, title: string) =>
  page.evaluate(([appName, title]) => (window as unknown as Hooks).ubuntu.notify({ app: appName, appName, icon: 'cog-wheel-symbolic', title, body: '' }), [appName, title]);
const saved = (page: Page, key: string, value: object) => page.addInitScript(([k, v]) => localStorage.setItem(k, v), [`ubuntu.${key}.v1`, JSON.stringify(value)]);
const off = (page: Page) => page.locator('.lock .off');
const entry = (page: Page) => page.locator('.lock').getByRole('textbox', { name: 'Password' });
const caps = (page: Page, on: boolean) => page.evaluate((on) => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'CapsLock', modifierCapsLock: on })), on);

async function session(page: Page) {
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

test('login: "Not listed?" asks for a name and then a password; Esc and the back button return to the list', async ({ page }) => {
  await page.goto('/desktop/');
  const prompt = page.locator('.gdm-prompt');
  await page.getByRole('button', { name: 'Not listed?' }).click();
  await expect(prompt.getByRole('textbox', { name: 'Username' })).toBeFocused();
  await expect(prompt.locator('.nobody')).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Show Password' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose Session' })).toHaveCount(0);
  await page.keyboard.type('ada');
  await page.keyboard.press('Enter');
  await expect(prompt.getByRole('textbox', { name: 'Password' })).toBeFocused();
  await expect(prompt.getByRole('textbox')).toHaveValue('');
  await expect(prompt.locator('.nobody')).toBeVisible();
  await prompt.getByRole('button', { name: 'Back' }).click();
  await expect(page.locator('.gdm-user')).toBeFocused();
  await page.locator('.gdm-user').click();
  await expect(prompt).toContainText('Abhishek Agarwal');
  await page.keyboard.press('Escape');
  await expect(prompt).toHaveCount(0);
  await expect(page.locator('.gdm-user')).toBeFocused();
});

test('login: the password shows as dots until the eye is pressed, and caps lock is told', async ({ page }) => {
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  const field = page.locator('.gdm-prompt').getByRole('textbox', { name: 'Password' });
  await page.keyboard.type('secret');
  await expect(field).toHaveClass(/dots/);
  await page.getByRole('button', { name: 'Show Password' }).click();
  await expect(field).not.toHaveClass(/dots/);
  await expect(field).toBeFocused();
  await caps(page, true);
  await expect(page.getByText('Caps lock is on')).toBeVisible();
  await caps(page, false);
  await expect(page.getByText('Caps lock is on')).toHaveCount(0);
});

test('the login screen is dark and orange whatever the user chose', async ({ page }) => {
  await saved(page, 'settings', { style: 'light', accent: 'teal' });
  const look = () => page.evaluate(() => [document.documentElement.dataset.style, document.documentElement.style.getPropertyValue('--accent')]);
  await page.goto('/desktop/');
  await expect(page.locator('.gdm-user')).toBeVisible();
  const greeter = await look();
  expect(greeter[0]).toBe('dark');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  const user = await look();
  expect(user[0]).toBe('light');
  expect(user[1]).not.toBe(greeter[1]);
});

test('without the password part, choosing a user logs in, and a lock screen that cannot load lets the user stay', async ({ page }) => {
  await page.route(/\/_astro\/(AuthPrompt|Lock)\.[\w-]+\.js$/, (r) => r.abort());
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await expect(page.locator('.session')).toBeVisible();
  await lock(page);
  await expect(page.locator('.session')).not.toHaveAttribute('inert');
});

test('locked by hand the screen turns off; a click only turns it on, and a key is typed too', async ({ page }) => {
  await session(page);
  await page.mouse.move(400, 300);
  await lock(page);
  await expect(off(page)).toHaveClass(/\bon\b/);
  await page.mouse.click(400, 300); // without moving
  await expect(off(page)).not.toHaveClass(/\bon\b/);
  await expect(entry(page)).toHaveCount(0);
  await page.mouse.click(400, 300);
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.lock')).toHaveCount(0);
  await lock(page);
  await expect(off(page)).toHaveClass(/\bon\b/);
  await page.keyboard.press('k');
  await expect(off(page)).not.toHaveClass(/\bon\b/);
  await expect(entry(page)).toHaveValue('k');
});

test('locked by itself the screen stays on; the hint comes after 4 seconds, and the prompt leaves after 2 minutes', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-27T13:27:00') });
  await saved(page, 'settings', { clock24: true });
  await session(page);
  await page.clock.fastForward('05:01');
  await expect(page.locator('.lock-date')).toHaveText('Sunday December 27');
  await expect(page.locator('.lock-time')).toHaveText('13:32');
  await expect(page.locator('.lock-hint')).toHaveText('Click or press a key to unlock');
  await expect(page.locator('.lock-hint')).not.toHaveClass(/shown/);
  await page.clock.runFor(4100);
  await expect(page.locator('.lock-hint')).toHaveClass(/shown/);
  await expect(off(page)).not.toHaveClass(/\bon\b/);
  await page.keyboard.press('q');
  await expect(entry(page)).toBeFocused();
  await page.clock.fastForward('01:59');
  await expect(entry(page)).toHaveCount(1);
  await page.clock.fastForward('00:02');
  await expect(entry(page)).toHaveCount(0);
  await expect(page.locator('.lock-clock')).toBeVisible();
});

test('the lock screen has the status icons, but no clock in the top bar and no Activities', async ({ page }) => {
  await session(page);
  await lock(page);
  const bar = page.locator('.lock .panel');
  await expect(bar.locator('[data-icon]').first()).toBeVisible();
  await expect(bar.getByRole('button')).toHaveCount(1);
});

test('the wheel opens the prompt and brings the clock back', async ({ page }) => {
  await session(page);
  await lock(page);
  await expect(off(page)).toHaveClass(/\bon\b/);
  await page.mouse.move(400, 300);
  await expect(off(page)).not.toHaveClass(/\bon\b/);
  await page.mouse.wheel(0, 100);
  await expect(entry(page)).toBeFocused();
  await page.mouse.wheel(0, -100);
  await expect(page.locator('.lock-clock')).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
});

test('while locked, notifications are listed by app and turn the screen on; their banners come after unlocking', async ({ page }) => {
  await session(page);
  await lock(page);
  await expect(off(page)).toHaveClass(/\bon\b/);
  await notify(page, 'Files', 'Copy finished');
  await expect(off(page)).not.toHaveClass(/\bon\b/);
  await notify(page, 'Files', 'Copy finished again');
  await notify(page, 'Text Editor', 'Saved');
  const notes = page.locator('.lock .note');
  await expect(notes).toHaveCount(2);
  await expect(notes.filter({ hasText: 'Files' }).locator('.count')).toHaveText('2');
  await expect(notes.filter({ hasText: 'Text Editor' }).locator('.count')).toHaveCount(0);
  await expect(page.locator('.lock')).not.toContainText('Copy finished');
  await expect(page.locator('.banner-area')).toHaveCount(0);
  await page.keyboard.press('x');
  await page.keyboard.press('Enter');
  await expect(page.locator('.lock')).toHaveCount(0);
  await expect(page.locator('.banner-area')).toContainText('Copy finished');
});

test('Settings can keep notifications off the lock screen', async ({ page }) => {
  await saved(page, 'prefs', { lockScreenNotifications: false });
  await session(page);
  await lock(page);
  await notify(page, 'Files', 'Copy finished');
  await expect(page.locator('.lock-clock')).toBeVisible();
  await expect(page.locator('.lock .note')).toHaveCount(0);
});

test('Esc and a click right after it give a new entry with the focus, not the one that was leaving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await session(page);
  await lock(page);
  await page.keyboard.press('a');
  await expect(entry(page)).toHaveValue('a');
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return new Promise<void>((done) => requestAnimationFrame(() => (document.querySelector<HTMLElement>('.lock')!.click(), done())));
  });
  await expect(entry(page)).toHaveCount(1); // the old one is gone
  await expect(entry(page)).toHaveValue('');
  await expect(entry(page)).toBeFocused();
});

test('Enter and Space only open the password entry, and it is empty', async ({ page }) => {
  await session(page);
  for (const key of ['Enter', 'Space']) {
    await lock(page);
    await page.keyboard.press(key);
    await expect(entry(page)).toBeFocused();
    await expect(entry(page)).toHaveValue('');
    await page.keyboard.press('Enter');
    await expect(page.locator('.lock')).toHaveCount(0);
  }
});

test('after unlocking, the window in use has the keys again', async ({ page }) => {
  await session(page);
  await page.evaluate(() => (window as unknown as { ubuntu: { launch: (app: string) => Promise<string> } }).ubuntu.launch('text-editor'));
  const text = page.locator('textarea.editor');
  await expect(text).toBeFocused();
  await lock(page);
  await page.keyboard.press('Enter');
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(text).toBeFocused();
});

test('on a phone the logo and the buttons of the login screen do not touch', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  const gear = (await page.getByRole('button', { name: 'Choose Session' }).boundingBox())!;
  const logo = (await page.locator('.gdm-logo').boundingBox())!;
  expect(logo.x).toBeGreaterThanOrEqual(0);
  expect(logo.x + logo.width).toBeLessThanOrEqual(gear.x);
});
