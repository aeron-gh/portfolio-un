import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const toggle = (page: Page, name: string) => settings(page).getByRole('switch', { name, exact: true });
const button = (page: Page, name: string) => settings(page).getByRole('button', { name, exact: true });
const slider = (page: Page, name: string) => settings(page).getByRole('slider', { name, exact: true });
const row = (page: Page, name: string) => settings(page).locator('button.adw-row').filter({ hasText: name });

async function open(page: Page, again = false) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await (again ? page.reload() : page.goto('/desktop/?test-apps'));
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'universal-access' }));
  await expect(toggle(page, 'Always Show Accessibility Menu')).toBeVisible();
}

test('Accessibility: a row with a switch of its own shows its rows only while it is on', async ({ page }) => {
  await open(page);
  await row(page, 'Typing').click();
  await button(page, 'Repeat Keys').click();
  await expect(slider(page, 'Speed')).toBeVisible();
  await button(page, 'Repeat Keys').click();
  await expect(slider(page, 'Speed')).toHaveCount(0);
  const beep = toggle(page, 'Beep when modifier key is pressed');
  await button(page, 'Sticky Keys').click();
  await expect(beep).toHaveCount(0);
  await toggle(page, 'Sticky Keys').click();
  await expect(button(page, 'Sticky Keys')).toHaveAttribute('aria-expanded', 'true');
  await beep.click();
  await toggle(page, 'Sticky Keys').click();
  await expect(beep).toHaveCount(0);
  await toggle(page, 'Sticky Keys').click();
  await expect(beep).toBeChecked();
});

test('Accessibility: rows that need another choice wait for it', async ({ page }) => {
  await open(page);
  await row(page, 'Seeing').click();
  await expect(row(page, 'Configure')).toBeDisabled();
  await toggle(page, 'Screen Reader').click();
  await expect(row(page, 'Configure')).toBeEnabled();
  await button(page, 'Back').click();
  await row(page, 'Hearing').click();
  await expect(row(page, 'Test Flash')).toBeDisabled();
  await expect(row(page, 'Flash Area')).toBeDisabled();
  await toggle(page, 'Visual Alerts').click();
  await expect(row(page, 'Test Flash')).toBeEnabled();
  await expect(row(page, 'Flash Area')).toBeEnabled();
  await button(page, 'Back').click();
  await row(page, 'Zoom').click();
  await expect(toggle(page, 'Extend Outside Screen Edges')).toBeEnabled();
  await row(page, 'Magnifier View').click();
  await page.getByRole('option', { name: 'Follow Mouse Cursor' }).click();
  await expect(toggle(page, 'Extend Outside Screen Edges')).toBeDisabled();
  await expect(row(page, 'Follow Behavior')).toBeEnabled();
});

test('Accessibility: the text size counts from Apply on, and choices stay after a reload', async ({ page }) => {
  await open(page);
  await row(page, 'Seeing').click();
  const size = page.getByRole('slider', { name: 'Text Size' });
  await row(page, 'Text Size').click();
  await size.press('PageUp');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Text Size')).toContainText('Default');
  await row(page, 'Text Size').click();
  await size.press('PageUp');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(row(page, 'Text Size')).toContainText('Large');
  await row(page, 'Cursor Size').click();
  await settings(page).getByRole('radio', { name: 'Largest' }).click();
  await button(page, 'Back').last().click();
  await expect(row(page, 'Cursor Size')).toContainText('Largest');
  await expect(settings(page).getByRole('radio')).toHaveCount(0); // that page has slid out
  await button(page, 'Back').click();
  await row(page, 'Zoom').click();
  const factor = settings(page).getByRole('spinbutton', { name: 'Magnification Factor' });
  await factor.press('ArrowUp');
  await expect(factor).toHaveValue('2.25');
  await factor.fill('3.1');
  await factor.press('Enter');
  await expect(factor).toHaveValue('3.10');
  await open(page, true);
  await row(page, 'Zoom').click();
  await expect(factor).toHaveValue('3.10');
});

test('Accessibility: Overamplification is the switch of the Sound page, and off brings the volume back to 100%', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ubuntu.settings.v1', '{"volume":140}');
    localStorage.setItem('ubuntu.prefs.v1', '{"overamplify":true}');
  });
  await open(page);
  await row(page, 'Hearing').click();
  await expect(toggle(page, 'Overamplification')).toBeChecked();
  await toggle(page, 'Overamplification').click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.settings.v1')!).volume)).toBe(100);
  await settings(page).getByRole('button', { name: 'Sound', exact: true }).last().click();
  await expect(settings(page).getByRole('slider', { name: 'Balance' })).toBeVisible();
  await expect(toggle(page, 'Overamplification')).not.toBeChecked();
});
