import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const toggle = (page: Page, name: string) => settings(page).getByRole('switch', { name, exact: true });
const row = (page: Page, name: string) => settings(page).locator('button.adw-row').filter({ hasText: name });
const button = (page: Page) => page.locator('[data-panel-button="accessibility"]');
const menu = (page: Page) => page.getByRole('menu', { name: 'Accessibility' });
const item = (page: Page, name: string) => menu(page).getByRole('menuitemcheckbox', { name, exact: true });

async function open(page: Page, saved = {}) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(s)) localStorage.setItem(key, JSON.stringify(value));
  }, saved);
  await page.goto('/desktop/?test-apps');
  await login(page);
}
async function login(page: Page) {
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
const launch = (page: Page) => page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'universal-access' }));

test('the accessibility button shows while something is on, or always', async ({ page }) => {
  await open(page);
  await launch(page);
  const always = toggle(page, 'Always Show Accessibility Menu');
  await expect(always).toBeVisible();
  await expect(button(page)).toHaveCount(0);
  await always.click();
  await button(page).click();
  await expect(menu(page).getByRole('menuitemcheckbox')).toHaveText(['High Contrast', 'Zoom', 'Large Text', 'Screen Reader', 'Screen Keyboard', 'Visual Alerts', 'Sticky Keys', 'Slow Keys', 'Bounce Keys', 'Mouse Keys']);
  await item(page, 'Large Text').click();
  await expect(menu(page)).toHaveCount(0);
  await always.click();
  await expect(button(page)).toBeVisible();
  await row(page, 'Seeing').click();
  await expect(row(page, 'Text Size')).toContainText('Large');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.access.v1')!).textScale)).toBe(1.25);
  await page.reload();
  await login(page);
  await button(page).click();
  await expect(item(page, 'Large Text')).toBeChecked();
  await item(page, 'Large Text').click();
  await expect(button(page)).toHaveCount(0);
});

test('a row of Settings follows the menu, and Space turns a switch without closing the menu', async ({ page }) => {
  await open(page, { 'ubuntu.access.v1': { menu: true }, 'ubuntu.prefs.v1': { access: true } });
  await launch(page);
  await row(page, 'Typing').click();
  const beep = toggle(page, 'Beep when modifier key is pressed');
  await button(page).click();
  await page.keyboard.press('ArrowUp'); // nothing: no row is chosen yet
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press(' ');
  await expect(item(page, 'Sticky Keys')).toBeChecked();
  await expect(beep).toBeVisible();
  await page.keyboard.press(' ');
  await expect(item(page, 'Sticky Keys')).not.toBeChecked();
  await expect(beep).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(menu(page)).toHaveCount(0);
  await expect(beep).toBeVisible();
  await button(page).click();
  await menu(page).getByRole('menuitem', { name: 'Accessibility Settings' }).click();
  await expect(toggle(page, 'Always Show Accessibility Menu')).toBeVisible();
});

test('Left and Right go from one menu of the top bar to the next', async ({ page }) => {
  await open(page, { 'ubuntu.access.v1': { menu: true }, 'ubuntu.prefs.v1': { access: true, sources: 'us,de' } });
  const opened = page.locator('[data-panel-button][aria-expanded="true"]');
  await button(page).click();
  await expect(menu(page)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(opened).toHaveAttribute('data-panel-button', 'keyboard');
  await expect(page.getByRole('menu', { name: 'Keyboard' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(opened).toHaveAttribute('data-panel-button', 'accessibility');
  await expect(menu(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(opened).toHaveAttribute('data-panel-button', 'date-menu');
});

test('On/Off Shapes draws a shape on every switch', async ({ page }) => {
  await open(page, { 'ubuntu.access.v1': { menu: true }, 'ubuntu.prefs.v1': { access: true } });
  await launch(page);
  await row(page, 'Seeing').click();
  const width = (name: string) => toggle(page, name).locator('.switch').evaluate((el) => getComputedStyle(el, '::after').width);
  await expect(toggle(page, 'On/Off Shapes')).toBeVisible();
  expect(await width('On/Off Shapes')).toBe('auto');
  await toggle(page, 'On/Off Shapes').click();
  await expect.poll(() => width('On/Off Shapes')).toBe('2px');
  expect(await width('Reduced Motion')).toBe('10px');
  await button(page).click();
  expect(await item(page, 'Zoom').locator('.toggle').evaluate((el) => getComputedStyle(el, '::after').width)).toBe('10px');
});

test('Reduced Motion fades pages in place of sliding them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await launch(page);
  const moves = async (name: string) => {
    await row(page, name).click();
    return page.evaluate(() => document.querySelector('.panel.pushed')!.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes()).map((k) => ('transform' in k ? 'slides' : 'opacity' in k ? 'fades' : '')));
  };
  expect(new Set(await moves('Seeing'))).toEqual(new Set(['slides']));
  await toggle(page, 'Reduced Motion').click();
  await settings(page).getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('.panel.pushed')).toHaveCount(0);
  expect(new Set(await moves('Hearing'))).toEqual(new Set(['fades']));
});

test('Test Flash darkens the screen or the window, and never twice within half a second', async ({ page }) => {
  await open(page);
  await launch(page);
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver((all) => all.forEach((m) => m.addedNodes.forEach((n) => {
      if (n instanceof HTMLElement && 'flash' in n.dataset) seen.push(`${(m.target as HTMLElement).dataset.app ?? 'screen'} ${n.getAnimations()[0].effect!.getComputedTiming().iterations}`);
    }))).observe(document.body, { childList: true, subtree: true });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  await row(page, 'Hearing').click();
  await toggle(page, 'Visual Alerts').click();
  await row(page, 'Test Flash').click();
  await row(page, 'Test Flash').click();
  await expect.poll(seen).toEqual(['screen 3']);
  await row(page, 'Flash Area').click();
  await page.getByRole('option', { name: 'Entire Window' }).click();
  await page.waitForTimeout(500);
  await row(page, 'Test Flash').click();
  await expect.poll(seen).toEqual(['screen 3', 'settings 2']);
  await expect(page.locator('[data-flash]')).toHaveCount(0);
});
