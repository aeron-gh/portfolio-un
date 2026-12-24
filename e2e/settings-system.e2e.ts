import { expect, test, type Page } from '@playwright/test';

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([app, args]) => (window as unknown as Hooks).ubuntu.launch(app as string, args), [app, args]);
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
/** The page on top: one pushed over another makes it inert. */
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const heading = (page: Page) => top(page).locator('.headerbar .title');

async function open(page: Page, id = 'system') {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await launch(page, 'settings', { page: id });
  await expect(settings(page).locator('[data-page="system"] .adw-row').first()).toBeVisible();
}

test('System lists its pages, and Software Updates apart, with the mark of another program', async ({ page }) => {
  await open(page);
  const lists = top(page).locator('.adw-boxed-list');
  await expect(lists.nth(0).locator('.titles')).toHaveText([/^Region & Language/, /^Date & Time/, /^Users/, /^Remote Desktop/, /^Secure Shell/, /^About/]);
  await expect(lists.nth(1).locator('.titles')).toHaveText(['Software Updates']);
  await expect(lists.nth(1).locator('.adw-row > .sym')).toHaveAttribute('style', /external-link-symbolic/);
});

test('About: a new device name counts once it is applied, and the next Terminal has it', async ({ page }) => {
  await open(page);
  await top(page).getByRole('button', { name: /^About/ }).click();
  await expect(heading(page)).toHaveText('About');
  const name = top(page).getByRole('textbox', { name: 'Device Name' });
  const apply = top(page).getByRole('button', { name: 'Apply' });
  await expect(name).toHaveValue('aeron');
  await expect(top(page).locator('.pencil')).toBeVisible();
  await name.click();
  await expect(top(page).locator('.pencil')).toHaveCount(0);
  await expect(apply).toHaveCount(0);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1') ?? '{}').deviceName);
  await name.fill('My Laptop');
  expect(await saved()).toBeUndefined();
  await apply.click();
  await expect(apply).toHaveCount(0);
  await expect(name).toBeFocused(); // the button does not take the keyboard
  expect(await saved()).toBe('My Laptop');
  await name.fill("My Laptop's");
  await page.keyboard.press('Enter');
  expect(await saved()).toBe("My Laptop's");
  await launch(page, 'terminal');
  await expect(page.locator('.window[data-app="terminal"]')).toContainText('ubuntu@my-laptops:~$');
});

test('About: System Details are two columns, one in a narrow window, and Copy makes a report', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'about');
  await top(page).getByRole('button', { name: 'System Details' }).click();
  const dialog = page.getByRole('dialog', { name: 'System Details' });
  const [hardware, software] = [dialog.getByRole('region', { name: 'Hardware Information' }), dialog.getByRole('region', { name: 'Software Information' })];
  await expect(software).toContainText('Linux 7.0.0-48-generic');
  expect((await hardware.boundingBox())!.y).toBe((await software.boundingBox())!.y);
  await dialog.getByRole('button', { name: 'Copy' }).click();
  await expect(dialog.getByText('Details copied to clipboard')).toBeVisible();
  const report = await page.evaluate(() => navigator.clipboard.readText());
  expect(report).toMatch(/^# System Details Report\n---\n/);
  expect(report).toContain('**OS Name:**                                     Ubuntu 26.04.1 LTS');
  await page.keyboard.press('Escape');
  const b = (await settings(page).boundingBox())!;
  await page.mouse.move(b.x + b.width, b.y + b.height);
  await page.mouse.down();
  await page.mouse.move(b.x + 520, b.y + 600, { steps: 4 });
  await page.mouse.up();
  await top(page).getByRole('button', { name: 'System Details' }).click();
  await expect(async () => expect((await software.boundingBox())!.y).toBeGreaterThan((await hardware.boundingBox())!.y + 100)).toPass({ timeout: 3000 });
});

test('Secure Shell is a window over System, also after a visit to another page', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'about');
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(settings(page).locator('.panel')).toHaveCount(1); // About has slid away
  await top(page).getByRole('button', { name: /^Secure Shell/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Secure Shell' });
  await expect(dialog).toContainText('ssh aeron');
  await dialog.getByRole('button', { name: 'Copy' }).click();
  await expect(dialog.getByText('Command copied to clipboard')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('ssh aeron');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('a search result inside System opens there, and System in the list keeps it', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+f');
  await page.keyboard.type('hostname');
  await settings(page).locator('.row[data-id="about"]').click();
  await expect(heading(page)).toHaveText('About');
  await expect(settings(page).locator('.row.selected')).toHaveText('System');
  await settings(page).locator('.row[data-id="system"]').click();
  await expect(heading(page)).toHaveText('About');
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(heading(page)).toHaveText('System');
  await settings(page).locator('.row[data-id="sound"]').click();
  await settings(page).locator('.row[data-id="system"]').click();
  await expect(heading(page)).toHaveText('System');
});

test('asked for from outside, an inner page is there at once and does not slide in', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { slid: number }).slid = 0;
    const own = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.matches('.panel')) (window as unknown as { slid: number }).slid++;
      return own.apply(this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'about');
  await expect(heading(page)).toHaveText('About');
  const slid = () => page.evaluate(() => (window as unknown as { slid: number }).slid);
  expect(await slid()).toBe(0);
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(settings(page).locator('.panel')).toHaveCount(1);
  expect(await slid()).toBeGreaterThan(0); // the counter counts: leaving does slide
});
