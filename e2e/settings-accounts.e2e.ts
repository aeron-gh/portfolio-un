import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const row = (page: Page, name: string) => settings(page).locator('.panel:not([inert]) button.adw-row').filter({ hasText: name });

/** Opens the window of one service. */
async function open(page: Page, service: string, title: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'online-accounts' }));
  await row(page, service).click();
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The Shell's own window asks for the password of a realm. */
async function password(page: Page) {
  const ask = page.getByRole('dialog', { name: 'Please enter your password below.' });
  await expect(ask.getByRole('textbox', { name: 'Password' })).toBeFocused();
  await page.keyboard.type('only-a-test');
  await page.keyboard.press('Enter');
  await expect(ask).toHaveCount(0);
}

test('Online Accounts: the password of a realm is asked for each time, and Cancel ends the sign-in', async ({ page }) => {
  const dialog = await open(page, 'Enterprise Authentication', 'Kerberos Account');
  await page.keyboard.type('me@EXAMPLE.COM');
  await page.keyboard.press('Enter');
  const ask = page.getByRole('dialog', { name: 'Please enter your password below.' });
  await expect(ask.getByRole('button', { name: 'Continue' })).toBeEnabled();
  const remember = ask.getByRole('checkbox', { name: 'Remember this password' });
  await remember.click();
  await expect(remember).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(dialog.getByRole('group', { name: 'Operation was cancelled' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await password(page);
  await expect(dialog.getByRole('group', { name: 'Cannot find KDC' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await expect(ask).toBeVisible();
});

test('Online Accounts: a message wider than the window makes it wider, and it goes back after it', async ({ page }) => {
  const dialog = await open(page, 'Nextcloud', 'Nextcloud');
  const width = async () => (await dialog.boundingBox())!.width;
  expect(await width()).toBe(360);
  await page.keyboard.type('cloud.example.com');
  const toast = dialog.getByRole('status').filter({ hasText: 'Name or service not known' });
  await expect(toast).toBeVisible();
  await expect.poll(async () => Math.round((await width()) - (await toast.boundingBox())!.width)).toBe(24);
  expect(await width()).toBeGreaterThan(500);
  const hint = dialog.getByText('Copy the authorization URL');
  expect((await hint.boundingBox())!.height).toBe(17); // one line now
  await toast.getByRole('button', { name: 'Dismiss' }).click();
  await expect.poll(width).toBe(360);
  expect((await hint.boundingBox())!.height).toBe(34);
});

test('Online Accounts: a long error makes the window as wide as its line', async ({ page }) => {
  const dialog = await open(page, 'Enterprise Authentication', 'Kerberos Account');
  const before = (await dialog.boundingBox())!.width;
  await page.keyboard.type('me@EXAMPLE.COM');
  await page.keyboard.press('Enter');
  await password(page);
  const error = dialog.getByRole('group', { name: 'Cannot find KDC for realm "EXAMPLE.COM"' });
  await expect(error).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())!.width).toBeGreaterThan(before + 30);
  await expect(error).toHaveCSS('height', '46px'); // its button is beside the text, not under it
});

test('Online Accounts: Sign In keeps its color under the mouse', async ({ page }) => {
  const dialog = await open(page, 'Microsoft 365', 'Microsoft 365 Account');
  const button = dialog.getByRole('button', { name: 'Sign In…' });
  const color = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
  await button.hover();
  await expect(button).toHaveCSS('background-image', /gradient/);
  await expect(button).toHaveCSS('background-color', color);
});

test('Online Accounts: Microsoft 365 asks for a tenant only with an organization account', async ({ page }) => {
  const dialog = await open(page, 'Microsoft 365', 'Microsoft 365 Account');
  const signIn = dialog.getByRole('button', { name: 'Sign In…' });
  const tenant = dialog.getByRole('textbox', { name: 'Tenant ID' });
  await expect(signIn).toBeEnabled();
  await expect(tenant).toHaveCount(0);
  await dialog.getByRole('switch', { name: 'Use Organization Account' }).click();
  await expect(signIn).toBeDisabled();
  await tenant.fill('00000000-0000-0000-0000-000000000000');
  await expect(signIn).toBeEnabled();
  await tenant.fill('');
  await dialog.getByRole('switch', { name: 'Use Organization Account' }).click();
  await expect(tenant).toHaveCount(0);
  await expect(signIn).toBeEnabled();
});

test('Online Accounts: a sign-in that finds no server says so, and Try Again asks again', async ({ page }) => {
  const dialog = await open(page, 'Enterprise Authentication', 'Kerberos Account');
  const principal = dialog.getByRole('textbox', { name: 'Principal' });
  const signIn = dialog.getByRole('button', { name: 'Sign In', exact: true });
  await expect(principal).toBeFocused();
  await expect(signIn).toBeDisabled();
  await principal.fill('me@EXAMPLE.COM');
  await expect(signIn).toBeEnabled();
  await principal.press('Enter');
  await password(page);
  const banner = dialog.getByRole('group', { name: 'Cannot find KDC for realm "EXAMPLE.COM"' });
  await expect(banner).toBeVisible();
  const text = (await banner.getByText('Cannot find KDC').boundingBox())!;
  const again = (await banner.getByRole('button').boundingBox())!;
  expect(again.y - text.y - text.height).toBe(9); // no room side by side: the button is under the text
  expect(again.width).toBe(160);
  await expect(signIn).toBeDisabled(); // only Try Again goes on, until something changes
  await dialog.getByRole('button', { name: 'Try Again' }).click();
  await expect(dialog.getByRole('button', { name: 'Try Again' })).toHaveCount(0);
  await password(page);
  await expect(dialog.getByRole('button', { name: 'Try Again' })).toBeVisible();
  await principal.fill('me@OTHER.COM');
  await expect(dialog.getByRole('button', { name: 'Try Again' })).toHaveCount(0);
  await expect(signIn).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'Enterprise Authentication')).toBeFocused();
});

test('Online Accounts: the email window fills in its own passwords, and keeps nothing that was typed', async ({ page }) => {
  const dialog = await open(page, 'Email Server', 'Email');
  const field = (name: string, nth = 0) => dialog.getByRole('textbox', { name, exact: true }).nth(nth);
  await expect(field('Name')).toBeFocused();
  expect(await field('Name').evaluate((el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!))).toBe(await field('Name').inputValue());
  await field('IMAP Server').fill('old.example.com');
  await field('Email').fill('me@example.com');
  await expect(field('IMAP Server')).toHaveValue(''); // another address starts over
  await field('Password').fill('only-a-test');
  await expect(field('Password', 1)).toHaveValue('only-a-test');
  await expect(field('Password', 2)).toHaveValue('only-a-test');
  await expect(field('Password')).toHaveClass(/dots/);
  await expect(dialog.getByRole('status')).toContainText('Unable to auto-detect IMAP and SMTP settings');
  await field('IMAP Server').fill('imap.example.com');
  await field('Username').fill('me');
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url() + (r.postData() ?? '')));
  await dialog.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(dialog.getByRole('group', { name: 'IMAP: Error resolving “imap.example.com”: Name or service not known' })).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('only-a-test');
});

test('Online Accounts: a browser sign-in waits, and Nextcloud has none before its server answers', async ({ page }) => {
  let dialog = await open(page, 'Google', 'Google Account');
  await expect(dialog.getByRole('button', { name: 'Sign In…' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Copy Link' }).click();
  await expect(dialog.getByRole('status')).toContainText('Copied to clipboard');
  await expect(dialog.getByRole('img', { name: 'Loading' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Sign In…' })).toBeHidden();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await row(page, 'Nextcloud').click();
  dialog = page.getByRole('dialog', { name: 'Nextcloud', exact: true });
  await dialog.getByRole('textbox', { name: 'Server Address' }).fill('cloud.example.com');
  await expect(dialog.getByRole('img', { name: 'Loading' })).toBeVisible();
  await expect(dialog.getByRole('status')).toContainText('Error resolving “cloud.example.com”: Name or service not known');
  await expect(dialog.getByRole('button', { name: 'Sign In…' })).toBeDisabled();
});
