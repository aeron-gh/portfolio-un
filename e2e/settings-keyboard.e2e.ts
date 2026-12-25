import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; windows: () => { app: string }[]; overview: () => { mode: string } } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const row = (page: Page, name: string) => top(page).locator('button.adw-row').filter({ hasText: name });
const dialog = (page: Page, name: string) => settings(page).getByRole('dialog', { name, exact: true });
const button = (page: Page, name: string) => settings(page).getByRole('dialog').last().getByRole('button', { name, exact: true });
const shortcut = (page: Page, id: string) => settings(page).locator(`[data-shortcut="${id}"]`);
const windows = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.windows().map((w) => w.app));
const overview = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.overview().mode);
const sources = (page: Page) => top(page).locator('[data-source] .titles').allTextContents();

async function logIn(page: Page) {
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await logIn(page);
  await page.evaluate(() => void (window as unknown as Hooks).ubuntu.launch('settings', { page: 'keyboard' }));
  await expect(top(page)).toContainText('Input Sources');
}
async function openShortcuts(page: Page, section: string) {
  await open(page);
  await row(page, 'View and Customize Shortcuts').click();
  await dialog(page, 'Keyboard Shortcuts').getByRole('button', { name: section }).click();
  await expect(button(page, 'Back')).toBeFocused();
}

test('Input sources: one is found under Other, added once, moved, and the last one cannot be removed', async ({ page }) => {
  await open(page);
  expect(await sources(page)).toEqual(['English (US)']);
  const add = async () => {
    await row(page, 'Add Input Source').click();
    await button(page, 'More…').click();
    await expect(dialog(page, 'Add Input Source').getByRole('searchbox')).toBeFocused();
    await page.keyboard.type('germ aus');
    await button(page, 'Other').click();
    await expect(button(page, 'Add')).toBeDisabled();
    await button(page, 'German (Austria)').dblclick();
    await expect(dialog(page, 'Add Input Source')).toHaveCount(0);
  };
  await add();
  await add();
  expect(await sources(page)).toEqual(['English (US)', 'German (Austria)']);
  const menu = async (n: number, item: string) => {
    await top(page).getByRole('button', { name: 'View More' }).nth(n).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  await menu(1, 'Move Up');
  expect(await sources(page)).toEqual(['German (Austria)', 'English (US)']);
  await menu(1, 'Remove');
  expect(await sources(page)).toEqual(['German (Austria)']);
  await top(page).getByRole('button', { name: 'View More' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Move Up', 'Move Down', 'View Keyboard Layout']);
});

test('Compose Key: turning it on stores nothing before a key is picked, and turning it off forgets it', async ({ page }) => {
  await open(page);
  await row(page, 'Compose Key').click();
  await expect(top(page).getByRole('radio', { name: 'Caps Lock' })).toBeDisabled();
  await top(page).getByRole('switch', { name: 'Compose Key' }).click();
  await page.keyboard.press('Escape');
  await expect(row(page, 'Compose Key')).toContainText('Disabled');
  await row(page, 'Compose Key').click();
  await expect(top(page).getByRole('switch', { name: 'Compose Key' })).not.toBeChecked();
  await top(page).getByRole('switch', { name: 'Compose Key' }).click();
  await top(page).getByRole('radio', { name: 'Caps Lock' }).click();
  await page.keyboard.press('Escape');
  await expect(row(page, 'Compose Key')).toContainText('Caps Lock');
  await row(page, 'Compose Key').click();
  await top(page).getByRole('switch', { name: 'Compose Key' }).click();
  await expect(top(page).getByRole('radio', { name: 'Caps Lock' })).toBeChecked(); // still marked, but not stored
  await page.keyboard.press('Escape');
  await expect(row(page, 'Compose Key')).toContainText('Disabled');
});

test('A changed shortcut works on the desktop at once, and after a reload; the editor keeps its keys to itself', async ({ page }) => {
  await openShortcuts(page, 'System');
  await shortcut(page, 'toggle-application-view').click();
  await page.keyboard.press('Control+Alt+t'); // the terminal's: it opens none here
  await expect(dialog(page, 'Set Shortcut')).toContainText('Ctrl+Alt+T is already being used for Launch terminal. If you replace it, Launch terminal will be disabled');
  expect(await windows(page)).toEqual(['settings']);
  await button(page, 'Replace').click();
  await expect(shortcut(page, 'toggle-application-view')).toContainText('Ctrl+Alt+T');
  await page.keyboard.press('Control+Alt+t');
  await expect.poll(() => overview(page)).toBe('apps');
  await page.reload();
  await logIn(page);
  await page.keyboard.press('Control+Alt+t');
  await expect.poll(() => overview(page)).toBe('apps');
  expect(await windows(page)).toEqual([]);
});

test('The editor: letters alone do nothing, Escape cancels, Backspace takes the key away and Reset brings it back', async ({ page }) => {
  await openShortcuts(page, 'Windows 4 modified');
  await shortcut(page, 'minimize').click();
  await page.keyboard.press('h');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(dialog(page, 'Set Shortcut')).toContainText('Press Esc to cancel');
  await page.keyboard.press('Escape');
  await expect(dialog(page, 'Set Shortcut')).toHaveCount(0);
  await expect(shortcut(page, 'minimize')).toContainText('Super+H');
  await shortcut(page, 'minimize').click();
  await page.keyboard.press('Backspace');
  await button(page, 'Set').click();
  await expect(shortcut(page, 'minimize')).toContainText('Disabled');
  await shortcut(page, 'minimize').getByRole('button', { name: 'Reset Shortcut' }).click();
  await expect(shortcut(page, 'minimize')).toContainText('Super+H');
  await expect(shortcut(page, 'minimize').getByRole('button', { name: 'Reset Shortcut' })).toHaveCount(0);
  await button(page, 'Back').click();
  await expect(dialog(page, 'Keyboard Shortcuts').getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Alt+F4'); // with a dialog open it closes only the dialog
  await expect(dialog(page, 'Keyboard Shortcuts')).toHaveCount(0);
  expect(await windows(page)).toEqual(['settings']);
  await page.keyboard.press('Alt+F4');
  await expect.poll(() => windows(page)).toEqual([]);
});

test('A custom shortcut runs its command, is renamed by closing its window, and Reset All leaves it', async ({ page }) => {
  await openShortcuts(page, 'Custom Shortcuts');
  await button(page, 'Add Shortcut…').click();
  await page.keyboard.type('lost'); // nothing has the focus yet
  await page.keyboard.press('Tab');
  await page.keyboard.type('My files');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Add')).toBeDisabled();
  await page.keyboard.type('nautilus');
  await button(page, 'Set Shortcut…').click();
  await page.keyboard.press('Control+Alt+j');
  await button(page, 'Add').click();
  await expect(shortcut(page, 'custom0')).toHaveText(/My files\s*Ctrl\+Alt\+J/);
  await shortcut(page, 'custom0').click();
  await dialog(page, 'Set Custom Shortcut').getByRole('textbox', { name: 'Name' }).fill('Files');
  await button(page, 'Close').click();
  await expect(shortcut(page, 'custom0')).toHaveText(/^\s*Files\s*Ctrl/);
  await button(page, 'Back').click();
  await button(page, 'Reset All…').click();
  await settings(page).getByRole('alertdialog').getByRole('button', { name: 'Reset All' }).click();
  await expect(dialog(page, 'Keyboard Shortcuts')).not.toContainText('modified');
  await button(page, 'Close').click();
  await page.keyboard.press('Control+Alt+j');
  await expect.poll(() => windows(page)).toEqual(['settings', 'files']);
});

test('Shortcut search shows sections, and Super alone opens nothing once its switch is off', async ({ page }) => {
  await open(page);
  await row(page, 'View and Customize Shortcuts').click();
  const box = dialog(page, 'Keyboard Shortcuts');
  await page.keyboard.type('win lock');
  await expect(box.locator('h2')).toHaveText(['System']);
  await expect(box.locator('[data-shortcut]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(box.getByRole('searchbox')).toHaveValue('');
  await box.getByRole('switch', { name: 'Activities Overview Shortcut' }).click();
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await page.keyboard.press('Meta');
  await page.waitForTimeout(300); // long enough for one that should not open
  expect(await overview(page)).toBe('hidden');
});
