// The top bar's menus on the login and the lock screen, and the menu of the password entry.
import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { lock: () => void; launch: (app: string) => Promise<string> } };
const lock = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.lock());
const names = (menu: Locator) => menu.getByRole('menuitem').allTextContents();
const switches = (menu: Locator) => menu.getByRole('switch').locator('.title').allTextContents();
const quick = (page: Page) => page.getByRole('dialog', { name: 'System' });
const entry = (page: Page) => page.getByRole('textbox', { name: 'Password' });

async function login(page: Page) {
  await page.goto('/desktop/');
  await expect(page.locator('.gdm-user')).toBeFocused();
}
async function session(page: Page) {
  await login(page);
  await page.keyboard.press('Enter');
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
/** Locked, with the screen on. */
async function locked(page: Page) {
  await session(page);
  await lock(page);
  await expect(page.locator('.lock .off')).toHaveClass(/\bon\b/);
  await page.mouse.move(300, 500);
  await expect(page.locator('.lock .off')).not.toHaveClass(/\bon\b/);
}

test('login: Quick Settings has no way into Settings, and its power menu asks before it restarts', async ({ page }) => {
  await login(page);
  await page.locator('.gdm-user').click();
  await expect(entry(page)).toBeFocused();
  await page.getByRole('button', { name: 'System menu' }).click();
  for (const name of ['Take Screenshot', 'Settings', 'Lock Screen']) await expect(quick(page).getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(quick(page).locator('.battery')).toBeDisabled();
  await quick(page).getByRole('button', { name: 'Open power profiles menu' }).click();
  await expect(page.getByRole('menu', { name: 'Power Mode' })).not.toContainText('Settings');
  await page.keyboard.press('Escape');
  await quick(page).getByRole('button', { name: 'Power Off Menu' }).click();
  const power = page.getByRole('menu', { name: 'Power Off' });
  expect((await names(power)).map((t) => t.trim())).toEqual(['Suspend', 'Restart…', 'Power Off…']);
  await power.getByRole('menuitem', { name: 'Restart…' }).click();
  const ask = page.getByRole('alertdialog', { name: 'Restart' });
  await expect(ask).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(entry(page)).toBeFocused(); // Esc went to the dialog only
});

test('login: Suspend darkens the screen at once, and the key that wakes it does nothing else', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'System menu' }).click();
  await quick(page).getByRole('button', { name: 'Power Off Menu' }).click();
  await page.getByRole('menuitem', { name: 'Suspend' }).click();
  await expect(page.locator('.suspended')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.suspended')).toHaveCount(0);
  await expect(page.locator('.gdm-user')).toBeFocused();
  await expect(page.locator('.gdm-users')).not.toHaveClass(/gone/);
});

test('login: what is switched there is not the visitor\'s own', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'System menu' }).click();
  await quick(page).getByRole('switch', { name: 'Do Not Disturb' }).click();
  await expect(quick(page).getByRole('switch', { name: 'Do Not Disturb' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.gdm [data-icon="notifications-disabled-symbolic"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.gdm-user')).toBeFocused();
  await page.getByRole('button', { name: 'Accessibility' }).click();
  const tiles = page.getByRole('dialog', { name: 'Accessibility' });
  expect(await switches(tiles)).toEqual(['High Contrast', 'Zoom', 'Large Text', 'Screen Reader', 'Screen Keyboard', 'Visual Alerts', 'Sticky Keys', 'Slow Keys', 'Bounce Keys', 'Mouse Keys']);
  await tiles.getByRole('switch', { name: 'Zoom' }).click();
  await expect(tiles.getByRole('switch', { name: 'Zoom' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Accessibility' }).click();
  await expect(tiles).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await expect(page.locator('.session .panel [data-icon="notifications-disabled-symbolic"]')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.getItem('ubuntu.access.v1'), JSON.parse(localStorage.getItem('ubuntu.settings.v1') ?? '{}').dnd ?? false])).toEqual([null, false]);
});

test('login: the clock opens a calendar without notifications, and its days take no clicks', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Date and time' }).click();
  const menu = page.getByRole('dialog', { name: 'Date and time' });
  await expect(menu.locator('.calendar')).toBeVisible();
  await expect(menu.locator('.message-list, .events, .world-clocks')).toHaveCount(0);
  await expect(menu.locator('.day:enabled')).toHaveCount(0);
  await menu.getByRole('button', { name: 'Next month' }).click();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.gdm-user')).toBeFocused();
});

test('lock: a menu opens over the lock screen only, and closing it does not open the password', async ({ page }) => {
  await locked(page);
  await page.locator('.lock').getByRole('button', { name: 'System menu' }).click();
  await expect(quick(page)).toHaveCount(1);
  await expect(quick(page).getByRole('button', { name: 'Take Screenshot' })).toBeVisible();
  for (const name of ['Settings', 'Lock Screen']) await expect(quick(page).getByRole('button', { name, exact: true })).toHaveCount(0);
  await quick(page).getByRole('button', { name: 'Power Off Menu' }).click();
  expect((await names(page.getByRole('menu', { name: 'Power Off' }))).map((t) => t.trim())).toEqual(['Suspend']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.keyboard.press('x'); // the menu has the keys
  await page.mouse.click(300, 500);
  await expect(quick(page)).toHaveCount(0);
  await expect(page.locator('.lock-clock')).toBeVisible();
  await page.mouse.click(300, 500);
  await expect(entry(page)).toBeFocused();
  await expect(entry(page)).toHaveValue('');
});

test('lock: the password keeps the keys after a menu, and the buttons beside it have no Settings row', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ubuntu.prefs.v1', JSON.stringify({ sources: 'us,de', access: true }));
    localStorage.setItem('ubuntu.access.v1', JSON.stringify({ menu: true }));
  });
  await locked(page);
  await page.keyboard.press('a');
  await expect(entry(page)).toHaveValue('a');
  const bar = page.locator('.lock .panel');
  await bar.getByRole('button', { name: 'Keyboard' }).click();
  await expect(page.getByRole('menu', { name: 'Keyboard' })).toHaveCount(1);
  expect(await names(page.getByRole('menu', { name: 'Keyboard' }))).toHaveLength(2);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('menu', { name: 'Accessibility' })).toBeVisible();
  await expect(page.getByRole('menu', { name: 'Accessibility' })).not.toContainText('Settings');
  await page.keyboard.press('ArrowLeft'); // the first button: nothing is left of it
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.keyboard.type('b');
  await expect(entry(page)).toHaveValue('ab');
});

test('the password entry has a menu: it shows the text, copies what is chosen and pastes', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page);
  await page.locator('.gdm-user').click();
  await page.keyboard.type('abc');
  const menu = page.getByRole('menu', { name: 'Password' });
  const item = (name: string) => menu.getByRole('menuitem', { name });
  await entry(page).click({ button: 'right' });
  await expect(item('Copy')).toHaveAttribute('aria-disabled', 'true');
  await expect(item('Paste')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter'); // Show Text is chosen
  await expect(menu).toHaveCount(0);
  await expect(entry(page)).not.toHaveClass(/dots/);
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('ContextMenu');
  await expect(item('Hide Text')).toBeVisible();
  await item('Copy').click();
  await expect(entry(page)).toBeFocused();
  await page.keyboard.press('End');
  await entry(page).click({ button: 'right' });
  await item('Paste').click();
  await expect(entry(page)).toHaveValue('abcabc');
});

test('a window has the keys again after a menu of the top bar', async ({ page }) => {
  await session(page);
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('text-editor'));
  const text = page.locator('textarea.editor');
  await expect(text).toBeFocused();
  for (const name of ['System menu', 'Date and time']) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('dialog', { name: name === 'System menu' ? 'System' : name })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(text).toBeFocused();
  }
  await page.getByRole('button', { name: 'System menu' }).click();
  await page.getByRole('button', { name: 'Date and time' }).hover(); // from one menu to the next
  await expect(page.getByRole('dialog', { name: 'Date and time' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(text).toBeFocused();
});
