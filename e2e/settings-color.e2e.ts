import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const row = (page: Page, name: string) => settings(page).getByRole('option', { name });
const button = (page: Page, name: string) => settings(page).getByRole('button', { name, exact: true });
const AUTOMATIC = 'Automatic - Built-in display';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'color' }));
  await expect(row(page, 'Built-In Screen')).toBeVisible();
});

test('Color Management: the screen opens to its profiles, and the chosen row has its own buttons', async ({ page }) => {
  await expect(row(page, AUTOMATIC)).toHaveCount(0);
  await expect(button(page, 'Add Profile')).toHaveCount(0);
  await row(page, 'Built-In Screen').click({ position: { x: 100, y: 27 } });
  await expect(row(page, 'Built-In Screen')).toHaveAttribute('aria-selected', 'true');
  await expect(button(page, 'Calibrate…')).toBeDisabled();
  await page.keyboard.press('ArrowDown');
  await expect(row(page, AUTOMATIC)).toHaveAttribute('aria-selected', 'true');
  await expect(button(page, 'Remove Profile')).toBeVisible();
  await expect(button(page, 'Add Profile')).toHaveCount(0);

  await settings(page).getByRole('switch', { name: 'Enable color management for Built-In Screen' }).click();
  await expect(row(page, AUTOMATIC)).toHaveCount(0);
  await expect(button(page, 'Show color profiles for Built-In Screen')).toBeDisabled();
});

test('Color Management: an added profile is used at once, and without any the screen is not calibrated', async ({ page }) => {
  await row(page, 'Built-In Screen').click({ position: { x: 100, y: 27 } });
  await button(page, 'Add Profile').click();
  const dialog = page.getByRole('dialog', { name: 'Add Profile' });
  await expect(dialog.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await expect(dialog.getByRole('option', { name: 'Swapped Red and Green' })).toBeInViewport({ ratio: 1 }); // it opens at the end
  await dialog.getByRole('option', { name: 'esRGB' }).click();
  await expect(dialog.getByText('Problems detected.')).toBeVisible();
  await dialog.getByRole('option', { name: 'D65' }).click();
  await expect(dialog.getByText('Problems detected.')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const inUse = settings(page).locator('[role="option"]:has(.mark .sym)');
  await expect(inUse).toHaveAccessibleName('02/16/2026 - D65');
  await row(page, AUTOMATIC).click({ position: { x: 100, y: 27 } });
  await button(page, 'Enable').click();
  await expect(inUse).toHaveAccessibleName(AUTOMATIC);
  await button(page, 'Remove Profile').click();
  await expect(inUse).toHaveAccessibleName('02/16/2026 - D65');
  await expect(button(page, 'Remove Profile')).toHaveCount(0);
  await row(page, 'D65').click({ position: { x: 100, y: 27 } });
  await expect(button(page, 'Set for All Users')).toBeDisabled(); // its file is there for everyone already
  await button(page, 'Remove Profile').click();
  await expect(row(page, 'Built-In Screen')).toContainText('Not Calibrated');
  await expect(settings(page).getByRole('switch', { name: 'Enable color management' })).toHaveCount(0);
});

test('Color Management: a profile for all users needs the password, and leaving the file window leaves both', async ({ page }) => {
  await row(page, 'Built-In Screen').click({ position: { x: 100, y: 27 } });
  await row(page, AUTOMATIC).click({ position: { x: 100, y: 27 } });
  await button(page, 'Set for All Users').click();
  const ask = page.getByRole('dialog', { name: 'Authentication Required' });
  await expect(ask).toContainText('install the color profile for all users');
  await ask.getByRole('button', { name: 'Cancel' }).click();

  await row(page, 'Built-In Screen').click({ position: { x: 100, y: 27 } });
  await button(page, 'Add Profile').click();
  await page.getByRole('button', { name: 'Import File…' }).click();
  const chooser = page.getByRole('dialog', { name: 'Select ICC Profile File' });
  await expect(chooser).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chooser).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Add Profile' })).toHaveCount(0);
});
