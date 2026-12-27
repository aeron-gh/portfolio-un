import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([app, args]) => (window as unknown as Hooks).ubuntu.launch(app as string, args), [app, args]);
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
/** The page on top: one pushed over another makes it inert. */
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const heading = (page: Page) => top(page).locator('.headerbar .title');
const saved = (page: Page, key: 'prefs' | 'settings') => page.evaluate((k) => JSON.parse(localStorage.getItem(`ubuntu.${k}.v1`) ?? '{}'), key);
const auth = (page: Page) => page.getByRole('dialog', { name: 'Authentication Required' });

async function logIn(page: Page) {
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
async function open(page: Page, id: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await logIn(page);
  await launch(page, 'settings', { page: id });
  await expect(heading(page).or(top(page).getByRole('tab').first())).toBeVisible();
}
/** No search result leads there, only the row in System. */
const openRemote = (page: Page) => top(page).getByRole('button', { name: /^Remote Desktop/ }).click();
async function unlock(page: Page) {
  await top(page).getByRole('button', { name: 'Unlock…' }).click();
  await auth(page).getByRole('textbox', { name: 'Password' }).fill('anything');
  await page.keyboard.press('Enter');
  await expect(auth(page)).toHaveCount(0);
}
async function logOut(page: Page) {
  await page.locator('.panel .status').click();
  await page.getByRole('button', { name: 'Power Off Menu' }).click();
  await page.getByRole('menuitem', { name: 'Log Out…' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Log Out' }).click();
  await expect(page.locator('.gdm')).toBeVisible();
}
/** Adds Guest, with a password. */
async function addGuest(page: Page) {
  await top(page).getByRole('button', { name: 'Add User' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add User' });
  await dialog.getByRole('textbox', { name: 'Full Name' }).fill('Guest');
  await dialog.getByRole('textbox', { name: 'Username' }).fill('guest');
  await dialog.getByRole('radio', { name: 'Set password now' }).click();
  await dialog.getByRole('button', { name: 'Next' }).click();
  const step = page.getByRole('dialog', { name: 'Set Password' });
  await expect(step.getByRole('textbox', { name: 'Password', exact: true })).toBeFocused();
  await page.keyboard.type('violet-Otter9-lamp');
  await page.keyboard.press('Escape'); // one step back
  await expect(dialog.getByRole('button', { name: 'Next' })).toBeFocused();
  await page.keyboard.press('Enter');
  await step.getByRole('textbox', { name: 'Confirm Password' }).fill('violet-Otter9-lamp');
  await step.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(heading(page)).toHaveText('Guest');
}

test('Users is locked until the password window is answered, and locked again in the next window', async ({ page }) => {
  await open(page, 'users');
  const [add, auto] = [top(page).getByRole('button', { name: 'Add User' }), top(page).getByRole('switch', { name: 'Automatic Login' })];
  await expect(top(page).getByText('Some settings are locked')).toBeVisible();
  await expect(add).toBeDisabled();
  await expect(auto).toBeDisabled();
  await expect(top(page).getByRole('button', { name: 'Password' })).toBeEnabled();
  await top(page).getByRole('button', { name: 'Unlock…' }).click();
  await expect(auth(page)).toContainText('Authentication is required to change user data');
  await expect(auth(page).getByRole('textbox', { name: 'Password' })).toBeFocused();
  await expect(auth(page).getByRole('button', { name: 'Authenticate' })).toBeDisabled();
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'a', modifierCapsLock: true })));
  await expect(auth(page).getByText('Caps lock is on')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keyup', { key: 'a' })));
  await expect(auth(page).getByText('Caps lock is on')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(auth(page)).toHaveCount(0);
  await expect(add).toBeDisabled();
  await unlock(page);
  await expect(top(page).getByText('Some settings are locked')).toHaveCount(0);
  await expect(add).toBeEnabled();
  await expect(auto).toBeEnabled();
  await top(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(settings(page)).toHaveCount(0);
  await launch(page, 'settings', { page: 'users' });
  await expect(top(page).getByText('Some settings are locked')).toBeVisible();
});

test('Select a File… cuts a square out of a picture for the avatar', async ({ page }) => {
  await open(page, 'users');
  await top(page).getByRole('button', { name: 'Change Avatar' }).click();
  await page.getByRole('button', { name: 'Select a File…' }).click();
  const chooser = page.getByRole('dialog', { name: 'Browse for more pictures' });
  await chooser.locator('[data-path="/home/ubuntu/Pictures/Wallpapers"]').dblclick();
  await chooser.locator('[data-path$="/ubuntu-light.avif"]').click();
  await chooser.getByRole('button', { name: 'Open', exact: true }).click();
  const area = page.locator('.crop-picture .area');
  const corners = area.locator('.corners');
  await expect(corners).toBeVisible();
  const [before, room] = [(await corners.boundingBox())!, (await area.boundingBox())!];
  expect(before.x + before.width / 2).toBeCloseTo(room.x + room.width / 2, 0); // in the middle to begin with
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(room.x - 200, before.y + before.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(corners).toHaveAttribute('d', /^M2 /); // no further than the picture: the line is 4px thick
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(area).toHaveCount(0);
  await expect.poll(async () => (await saved(page, 'settings')).avatar).toMatch(/^data:image\/webp;base64,/);
  await expect(top(page).getByRole('button', { name: 'Remove Avatar' })).toBeVisible();
});

test("one's own name and picture are the login screen's too", async ({ page }) => {
  await open(page, 'users');
  const name = top(page).getByRole('textbox', { name: 'Name' });
  await name.fill('Ada Lovelace');
  await top(page).getByRole('button', { name: 'Apply' }).click();
  await top(page).getByRole('button', { name: 'Change Avatar' }).click();
  await page.getByRole('button', { name: 'cat', exact: true }).click();
  await expect.poll(async () => (await saved(page, 'settings')).avatar).toMatch(/^data:image\/webp;base64,/);
  await logOut(page);
  await expect(page.locator('.gdm-user')).toContainText('Ada Lovelace');
  await expect(page.locator('.gdm-user img')).toHaveAttribute('src', /^data:image\/webp/);
  await logIn(page);
  await launch(page, 'settings', { page: 'users' });
  await top(page).getByRole('button', { name: 'Remove Avatar' }).click();
  await expect(top(page).getByRole('img', { name: 'Avatar of Ada Lovelace' })).toHaveText('AL');
  await expect(top(page).getByRole('button', { name: 'Remove Avatar' })).toHaveCount(0);
  expect((await saved(page, 'settings')).avatar).toMatch(/^data:image\/png;name=generated/);
});

test('Change Password: both new rows are red until the password is good and typed twice, and none of it is kept', async ({ page }) => {
  await open(page, 'users');
  await top(page).getByRole('button', { name: 'Password' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change Password' });
  const [old, now, again] = ['Current Password', 'New Password', 'Confirm Password'].map((name) => dialog.getByRole('textbox', { name }));
  const change = dialog.getByRole('button', { name: 'Change', exact: true });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await expect(now).toBeDisabled();
  await old.fill('old-secret');
  await expect(now).toBeEnabled();
  await expect(dialog.getByText('Passwords match')).toBeVisible();
  await now.fill('abc');
  await expect(now).toHaveAttribute('aria-invalid', 'true');
  await expect(again).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByText('Password needs to be longer')).toBeVisible();
  await now.fill('violet-Otter9-lamp');
  await expect(now).not.toHaveAttribute('aria-invalid');
  await expect(again).toHaveAttribute('aria-invalid', 'true');
  await expect(change).toBeDisabled();
  await again.fill('violet-Otter9-lam');
  await expect(dialog.getByText('Passwords do not match')).toBeVisible();
  await expect(change).toBeDisabled();
  await again.fill('violet-Otter9-lamp');
  await expect(again).not.toHaveAttribute('aria-invalid');
  await change.click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/violet|old-secret/);
});

test('another account: added, listed, the only one to log in automatically, and removed', async ({ page }) => {
  await open(page, 'users');
  await unlock(page);
  await top(page).getByRole('switch', { name: 'Automatic Login' }).click();
  expect((await saved(page, 'settings')).autoLogin).toBe(true);
  await expect(top(page).getByRole('switch', { name: 'Administrator' })).toHaveCount(0);
  await addGuest(page);
  await top(page).getByRole('switch', { name: 'Automatic Login' }).click();
  expect((await saved(page, 'settings')).autoLogin).toBe(false);
  expect((await saved(page, 'prefs')).users).toMatchObject([{ name: 'Guest', username: 'guest', admin: false, autoLogin: true, password: true }]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Otter9');
  await top(page).getByRole('switch', { name: 'Administrator' }).click();
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(heading(page)).toHaveText('Users');
  await expect(top(page).getByRole('switch', { name: 'Administrator' })).toHaveCount(1); // no longer the only one
  await expect(top(page).getByRole('switch', { name: 'Automatic Login' })).toHaveAttribute('aria-checked', 'false');
  await top(page).getByRole('button', { name: 'Guest' }).click();
  await top(page).getByRole('button', { name: 'Remove User…' }).click();
  const alert = page.getByRole('alertdialog', { name: 'Remove Guest?' });
  await alert.getByRole('button', { name: 'Cancel' }).click();
  await expect(heading(page)).toHaveText('Guest');
  await top(page).getByRole('button', { name: 'Remove User…' }).click();
  await alert.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(heading(page)).toHaveText('Users');
  await expect(top(page).getByText('Other Users')).toHaveCount(0);
  expect((await saved(page, 'prefs')).users).toEqual([]);
});

test('Automatic Login goes past the login screen when the computer starts', async ({ page }) => {
  await open(page, 'users');
  await unlock(page);
  await top(page).getByRole('switch', { name: 'Automatic Login' }).click();
  await page.reload();
  await expect(page.locator('.session')).toBeVisible();
  await expect(page.locator('.gdm')).toHaveCount(0);
});

test('Region & Language: new formats count from the next login on', async ({ page }) => {
  await open(page, 'region');
  const banner = top(page).getByText('Language and format will be changed after next login');
  const clock = page.locator('.clock-display .clock');
  await expect(banner).toHaveCount(0);
  await expect(clock).toContainText(/[AP]M/);
  await top(page).getByRole('button', { name: /^Formats/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Formats' });
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await expect(dialog.getByText('US Customary')).toBeVisible();
  await page.keyboard.type('king');
  await expect(dialog.locator('.format')).toHaveText(['United Kingdom']);
  await dialog.locator('.format').click();
  await expect(dialog.getByText('Metric')).toBeVisible();
  await dialog.getByRole('button', { name: 'Select' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(banner).toBeVisible();
  await expect(clock).toContainText(/[AP]M/);
  await top(page).getByRole('button', { name: 'Log Out…' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Log Out' }).click();
  await expect(page.locator('.gdm')).toBeVisible();
  await logIn(page);
  await expect(clock).not.toContainText(/[AP]M/);
  await clock.click();
  await expect(page.locator('.calendar .day-heading').first()).toHaveText('M'); // Monday first
  await page.keyboard.press('Escape');
  await launch(page, 'settings', { page: 'region' });
  await expect(top(page).getByRole('button', { name: /^Formats/ })).toContainText('United Kingdom');
  await expect(banner).toHaveCount(0);
});

test('Select Language: four languages, all of them behind the last row, and a second click takes one', async ({ page }) => {
  await open(page, 'region');
  await top(page).getByRole('button', { name: /^Language/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Select Language' });
  const rows = dialog.locator('.country');
  await expect(rows).toHaveText(['Australia', 'Canada', 'United Kingdom', 'United States']);
  await dialog.getByRole('button', { name: 'More…' }).click();
  await expect(rows).toHaveCount(19);
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('ire');
  await expect(rows).toHaveText(['Ireland']);
  await dialog.getByRole('button', { name: /Ireland/ }).click();
  await expect(dialog.getByRole('button', { name: /Ireland/ })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: /Ireland/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(top(page).getByRole('button', { name: /^Language/ })).toContainText('English (Ireland)');
});

test('Select Language: Escape twice closes it, even while the search field slides away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'region');
  await top(page).getByRole('button', { name: /^Language/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Select Language' });
  await dialog.getByRole('button', { name: 'More…' }).click();
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('Remote Desktop: sharing gets a port and a certificate, and only a made-up password is kept', async ({ page }) => {
  await open(page, 'system');
  await openRemote(page);
  const [port, verify] = [top(page).locator('.view:not([hidden]) .property').nth(1), top(page).getByRole('button', { name: 'Verify Fingerprint' })];
  const password = top(page).getByRole('textbox', { name: 'Password' });
  await expect(port).toContainText('—');
  await expect(verify).toBeDisabled();
  await expect(top(page).getByRole('switch', { name: 'Remote Control' })).toBeDisabled();
  const first = await password.inputValue();
  expect(first).toMatch(/^([A-Z][a-z-]+){5}$/);
  await top(page).getByRole('switch', { name: 'Desktop Sharing' }).click();
  await expect(port).toContainText('3389');
  await expect(top(page).getByRole('switch', { name: 'Remote Control' })).toBeEnabled();
  await verify.click();
  await expect(page.getByRole('dialog', { name: 'Encryption Fingerprint' }).locator('pre').first()).toHaveText(/^(([0-9A-F]{2}:){3}[0-9A-F]{2}\s+){3}([0-9A-F]{2}:){3}[0-9A-F]{2}\s*$/);
  await page.keyboard.press('Escape');
  await top(page).getByRole('button', { name: 'Generate New Password' }).click();
  await expect(password).not.toHaveValue(first);
  const second = await password.inputValue();
  await password.fill('typed-by-hand');
  await page.reload();
  await logIn(page);
  await launch(page, 'settings', { page: 'system' });
  await openRemote(page);
  await expect(password).toHaveValue(second);
  await expect(port).toContainText('3389');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('typed-by-hand');
});

test('Remote Login is locked on its own, and takes the next port', async ({ page }) => {
  await open(page, 'system');
  await openRemote(page);
  await top(page).getByRole('switch', { name: 'Desktop Sharing' }).click();
  await top(page).getByRole('tab', { name: 'Remote Login' }).click();
  const login = top(page).getByRole('switch', { name: 'Remote Login' });
  await expect(login).toBeDisabled();
  await expect(top(page).getByRole('textbox', { name: 'Username' })).toBeDisabled();
  await top(page).getByRole('button', { name: 'Unlock…' }).click();
  await expect(auth(page)).toContainText('Authentication is required to enable or disable remote sessions');
  await page.keyboard.type('anything');
  await page.keyboard.press('Enter');
  await expect(top(page).getByRole('textbox', { name: 'Username' })).toBeEnabled();
  await login.click();
  const port = top(page).locator('.view:not([hidden]) .property').nth(1);
  await expect(port).toContainText('3390');
  await open(page, 'system'); // the computer starts again: the system's own service is first now
  await openRemote(page);
  await expect(port).toContainText('3390');
  await top(page).getByRole('tab', { name: 'Remote Login' }).click();
  await expect(port).toContainText('3389');
});

test('Secure Shell asks for the password, and goes back when it does not get one', async ({ page }) => {
  await open(page, 'system');
  await top(page).getByRole('button', { name: /^Secure Shell/ }).click();
  const ssh = page.getByRole('dialog', { name: 'Secure Shell' }).getByRole('switch');
  await ssh.click();
  await expect(auth(page)).toContainText('Authentication is required to enable or disable remote login');
  await auth(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(ssh).toHaveAttribute('aria-checked', 'false');
  await ssh.click();
  await page.keyboard.type('anything');
  await page.keyboard.press('Enter');
  await expect(auth(page)).toHaveCount(0);
  await expect(ssh).toHaveAttribute('aria-checked', 'true');
});
