import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const toggle = (page: Page, name: string) => settings(page).getByRole('switch', { name, exact: true });
const row = (page: Page, name: string) => settings(page).locator('button.adw-row').filter({ hasText: name });

async function open(page: Page, again = false) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await (again ? page.reload() : page.goto('/desktop/?test-apps'));
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'wellbeing' }));
  await expect(toggle(page, 'Screen Time Limit')).toBeVisible();
}

test('Wellbeing: a daily limit is typed or stepped, and never goes under a minute', async ({ page }) => {
  await open(page);
  await expect(row(page, 'Daily Limit')).toBeDisabled();
  await expect(toggle(page, 'Grayscale')).toBeDisabled();
  await toggle(page, 'Screen Time Limit').click();
  await expect(toggle(page, 'Grayscale')).toBeEnabled();
  await row(page, 'Daily Limit').click();
  const pop = page.getByRole('dialog', { name: 'Daily Limit' });
  const time = pop.getByRole('textbox', { name: 'Time' });
  await expect(time).toBeFocused();
  await pop.getByRole('button', { name: 'Decrement Minute' }).click();
  await expect(row(page, 'Daily Limit')).toContainText('8 hours 45 minutes');
  await time.press('Home');
  await page.keyboard.type('0000');
  await expect(row(page, 'Daily Limit')).toContainText('1 minute');
  await expect(time).toHaveValue('00 01');
  await page.keyboard.press('Escape');
  await expect(row(page, 'Daily Limit')).toBeFocused();
  await open(page, true);
  await expect(row(page, 'Daily Limit')).toContainText('1 minute');
});

test('Wellbeing: without recording there is no limit, and Enable does not bring it back', async ({ page }) => {
  await open(page);
  await toggle(page, 'Screen Time Limit').click();
  await settings(page).getByRole('button', { name: 'More Information' }).click();
  await page.getByRole('button', { name: 'Disable Screen Time' }).click();
  await expect(settings(page).getByText('Screen Time Recording Disabled')).toBeVisible();
  await expect(settings(page).getByRole('button', { name: 'More Information' })).toHaveCount(0);
  await expect(toggle(page, 'Screen Time Limit')).toBeDisabled();
  await settings(page).getByRole('button', { name: 'Enable', exact: true }).click();
  await expect(settings(page).getByText('Screen Time Unavailable')).toBeVisible();
  await expect(toggle(page, 'Screen Time Limit')).toBeEnabled();
  await expect(toggle(page, 'Screen Time Limit')).not.toBeChecked();
});

test('Wellbeing: a break schedule needs movement breaks, the sound needs any', async ({ page }) => {
  await open(page);
  const schedule = row(page, 'Movement Break Schedule');
  await expect(schedule).toBeDisabled();
  await expect(toggle(page, 'Sounds')).toBeDisabled();
  await toggle(page, 'Eyesight Reminders').click();
  await expect(toggle(page, 'Sounds')).toBeEnabled();
  await expect(schedule).toBeDisabled();
  await toggle(page, 'Movement Reminders').click();
  await schedule.click();
  const list = page.getByRole('listbox', { name: 'Movement Break Schedule' });
  await expect(list.getByRole('option')).toHaveCount(4);
  await expect(list.getByRole('option', { selected: true })).toHaveAccessibleName('5 minutes / 30 minutes');
  await list.getByRole('option', { name: '1 minute / 20 minutes' }).click();
  await expect(list).toHaveCount(0);
  await open(page, true);
  await expect(schedule).toContainText('1 minute');
  await expect(schedule).toContainText('20 minutes');
  await expect(toggle(page, 'Eyesight Reminders')).toBeChecked();
});
