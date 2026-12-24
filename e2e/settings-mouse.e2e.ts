import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const view = (page: Page) => settings(page).locator('.view:not([hidden])');
const radio = (page: Page, group: string, name: string) => view(page).getByRole('radiogroup', { name: group }).getByRole('radio', { name });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1') ?? '{}'));

async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'mouse' }));
  await expect(view(page)).toBeVisible();
}

test('Mouse: the choices are kept, and the other mouse button can change the primary one', async ({ page }) => {
  await open(page);
  await expect(radio(page, 'Primary Button', 'Left')).toBeChecked();
  await radio(page, 'Primary Button', 'Right').click({ button: 'right' });
  await expect(radio(page, 'Primary Button', 'Right')).toBeChecked();
  await expect(radio(page, 'Scroll Direction', 'Traditional')).toBeChecked();
  await radio(page, 'Scroll Direction', 'Natural').click();
  await view(page).getByRole('switch', { name: 'Mouse Acceleration' }).click();
  await view(page).getByRole('slider', { name: 'Pointer Speed' }).focus();
  await page.keyboard.press('ArrowRight');
  expect(await saved(page)).toMatchObject({ leftHanded: true, mouseNatural: true, mouseAcceleration: false, mouseSpeed: 0.1, touchpadNatural: true });
  await radio(page, 'Scroll Direction', 'Natural').press('ArrowLeft');
  await expect(radio(page, 'Scroll Direction', 'Traditional')).toBeChecked();
  await expect(radio(page, 'Scroll Direction', 'Traditional')).toBeFocused();
});

test('Mouse: a film plays while the pointer is on its half, and stops where it is', async ({ page }) => {
  await open(page);
  const half = radio(page, 'Scroll Direction', 'Natural');
  const film = half.locator('video');
  const state = () => film.evaluate((v: HTMLVideoElement) => ({ paused: v.paused, moved: v.currentTime > 0 }));
  expect(await state()).toEqual({ paused: true, moved: false });
  await half.hover();
  await expect.poll(state).toEqual({ paused: false, moved: true });
  await view(page).getByText('Primary Button').hover();
  await expect.poll(state).toEqual({ paused: true, moved: true });
});

test('Touchpad: off, nothing else on its page can be changed', async ({ page }) => {
  await open(page);
  await settings(page).getByRole('tab', { name: 'Touchpad' }).click();
  await expect(radio(page, 'Secondary Click', 'Corner Push')).toBeChecked();
  await expect(radio(page, 'Scroll Method', 'Two Finger')).toBeChecked();
  await expect(radio(page, 'Scroll Direction', 'Natural')).toBeChecked();
  await view(page).getByRole('switch', { name: 'Touchpad', exact: true }).click();
  await expect(radio(page, 'Secondary Click', 'Two Finger Push')).toBeDisabled();
  await expect(view(page).getByRole('switch', { name: 'Tap to Click' })).toBeDisabled();
  await expect(view(page).getByRole('button', { name: 'Test Settings' })).toBeDisabled();
  await view(page).getByRole('switch', { name: 'Touchpad', exact: true }).click();
  await radio(page, 'Secondary Click', 'Two Finger Push').click();
  expect(await saved(page)).toMatchObject({ touchpad: true, touchpadFingers: true });
});

test('Test Settings: each click lights its own line for a moment, and the arrows say where there is more', async ({ page }) => {
  await open(page);
  await view(page).getByRole('button', { name: 'Test Settings' }).click();
  const test = page.getByRole('dialog', { name: 'Test Mouse & Touchpad' });
  const here = test.getByRole('button', { name: 'Click Here' });
  const lit = (name: string) => test.locator('li', { hasText: name }).locator('.success');
  await here.click();
  await expect(lit('Primary Click')).toBeVisible();
  await here.click({ button: 'right' });
  await expect(lit('Secondary Click')).toBeVisible();
  await expect(lit('Primary Click')).toHaveCount(0);
  await expect(lit('Secondary Click')).toHaveCount(0);
  await here.dblclick();
  await expect(lit('Double Click')).toBeVisible();
  await test.getByRole('tab', { name: 'Scrolling' }).click();
  await expect(test.locator('.arrow.bottom')).toBeVisible();
  await expect(test.locator('.arrow.top')).toHaveCount(0);
  await test.locator('.scroller').hover();
  await page.mouse.wheel(0, 5000);
  await expect(test.locator('.arrow.top')).toBeVisible();
  await expect(test.locator('.arrow.bottom')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(test).toHaveCount(0);
});

test('a narrow Mouse & Touchpad page has its tabs at the bottom and the pictures one above the other', async ({ page }) => {
  await open(page);
  const [first, second] = ['Traditional', 'Natural'].map((name) => radio(page, 'Scroll Direction', name));
  const below = async () => (await second.boundingBox())!.y - (await first.boundingBox())!.y;
  expect(await below()).toBe(0);
  const box = (await settings(page).boundingBox())!;
  await page.mouse.move(box.x + box.width + 2, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 380, box.y + 300, { steps: 8 });
  await page.mouse.up();
  await expect.poll(below).toBeGreaterThan(200);
  expect((await settings(page).getByRole('tab', { name: 'Touchpad' }).boundingBox())!.y - box.y).toBeGreaterThan(500);
});
