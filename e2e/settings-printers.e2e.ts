import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const add = (page: Page) => page.getByRole('button', { name: 'Add Printer…' });

test('Printers: the window looks for a printer, finds none, and Escape goes back to the button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'printers' }));
  await expect(page.getByRole('heading', { name: 'No Printers' })).toBeVisible();
  await add(page).focus();
  await page.keyboard.press('Enter');

  const window = page.getByRole('dialog', { name: 'Add Printer' });
  await expect(window.getByText('Searching for Printers')).toBeVisible();
  await page.keyboard.press('Escape'); // it has the keyboard at once
  await expect(window).toHaveCount(0);
  await expect(add(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(window.getByText('Searching for Printers')).toBeVisible();
  await expect(window.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  await page.keyboard.press('Tab'); // from the list to the entry, and only then to the header
  await expect(window.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('192.168.1.50');
  await expect(window.getByText('No Printers Found')).toBeVisible();
  await expect(window.getByRole('searchbox')).toHaveValue('192.168.1.50');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(window.getByRole('button', { name: 'Cancel' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);
  await expect(add(page)).toBeFocused();
});
