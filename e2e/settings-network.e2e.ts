import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const row = (page: Page, name: string) => top(page).locator('button.adw-row').filter({ hasText: name });
const editor = (page: Page) => page.locator('.editor');
const tab = (page: Page, name: string) => editor(page).getByRole('tab', { name });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';

async function open(page: Page, again = false) {
  if (again) await page.reload();
  else {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/desktop/?test-apps');
  }
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'network' }));
  await expect(row(page, 'Proxy')).toBeVisible();
}
async function addWireGuard(page: Page) {
  await top(page).getByRole('button', { name: 'Add VPN' }).click();
  await editor(page).getByRole('button', { name: 'WireGuard' }).click();
  await tab(page, 'WireGuard').click();
}

test('Network: the proxy switch counts at once, the rest waits for Save, and Cancel takes it back', async ({ page }) => {
  await open(page);
  await expect(row(page, 'Proxy')).toContainText('Off');
  await row(page, 'Proxy').click();
  const url = field(page, 'Configuration URL');
  await expect(url).toBeDisabled();
  await top(page).getByRole('switch', { name: 'Network Proxy' }).click();
  await expect(url).toBeEnabled();
  await expect(top(page).getByRole('button', { name: 'Save' })).toHaveCount(0);
  await expect(top(page).getByText('Web Proxy Autodiscovery is used')).toBeVisible();

  await row(page, 'Configuration').first().click();
  await page.getByRole('option', { name: 'Manual' }).click();
  await field(page, 'URL').first().fill('proxy.example.com');
  await expect(top(page).getByRole('button', { name: 'Back' })).toHaveCount(0);
  await page.keyboard.press('Escape'); // there is no way back while something waits
  await top(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(url).toBeVisible();
  await expect(top(page).getByRole('button', { name: 'Back' })).toBeVisible();

  await row(page, 'Configuration').first().click();
  await page.getByRole('option', { name: 'Manual' }).click();
  await expect(field(page, 'URL').first()).toHaveValue('');
  await field(page, 'URL').first().fill('proxy.example.com');
  await expect(top(page).getByRole('spinbutton', { name: 'HTTP Proxy Port' })).toHaveValue('8080');
  await top(page).getByRole('spinbutton', { name: 'SOCKS Host Port' }).fill('70000');
  await field(page, 'Ignored Hosts').fill('a.b c.d');
  await top(page).getByRole('button', { name: 'Save' }).click();
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(row(page, 'Proxy')).toContainText('Manual');

  await open(page, true);
  await row(page, 'Proxy').click();
  await expect(field(page, 'URL').first()).toHaveValue('proxy.example.com');
  await expect(top(page).getByRole('spinbutton', { name: 'SOCKS Host Port' })).toHaveValue('65535');
  await expect(field(page, 'Ignored Hosts')).toHaveValue('a.b, c.d');
});

test('Network: switching the proxy off saves what was typed too', async ({ page }) => {
  await open(page);
  await row(page, 'Proxy').click();
  const on = top(page).getByRole('switch', { name: 'Network Proxy' });
  await on.click();
  await field(page, 'Configuration URL').fill('http://wpad/wpad.dat');
  await expect(top(page).getByText('Web Proxy Autodiscovery is used')).toHaveCount(0);
  await on.click();
  await expect(top(page).getByRole('button', { name: 'Save' })).toHaveCount(0);
  await top(page).getByRole('button', { name: 'Back' }).click();
  await expect(row(page, 'Proxy')).toContainText('Off');
  await row(page, 'Proxy').click();
  await expect(field(page, 'Configuration URL')).toHaveValue('http://wpad/wpad.dat');
});

test('Network: a WireGuard VPN is added once its name, device and key are right, and can be removed', async ({ page }) => {
  await open(page);
  await addWireGuard(page);
  const add = editor(page).getByRole('button', { name: 'Add', exact: true });
  await expect(field(page, 'Connection Name')).toHaveValue('VPN 1');
  await expect(editor(page).getByRole('spinbutton', { name: 'Listen Port' })).toHaveValue('51820');
  await expect(add).toBeDisabled();
  await expect(add).toHaveAttribute('title', 'Invalid setting WireGuard');
  await field(page, 'Interface Name').fill('wg0');
  await field(page, 'Private Key').fill(KEY);
  await expect(field(page, 'Private Key')).toHaveClass(/dots/);
  await editor(page).getByRole('button', { name: 'Show/hide private key' }).click();
  await expect(field(page, 'Private Key')).not.toHaveClass(/dots/);
  await expect(add).toBeEnabled();
  await tab(page, 'IPv4').click();
  await editor(page).getByRole('radio', { name: 'Manual' }).click();
  await expect(add).toHaveAttribute('title', 'Invalid setting IPv4');
  await editor(page).getByRole('radio', { name: 'Automatic (DHCP)' }).click();
  await add.click();
  await expect(editor(page)).toHaveCount(0);

  const vpn = top(page).getByRole('switch', { name: 'VPN 1' });
  await expect(vpn).not.toBeChecked();
  await top(page).getByRole('button', { name: 'VPN Options' }).click();
  await expect(editor(page)).toContainText('Never');
  await page.keyboard.press('Escape'); // the window hears it before any click in it
  await expect(editor(page)).toHaveCount(0);
  await vpn.click();
  await expect(vpn).toBeChecked();
  await top(page).getByRole('button', { name: 'VPN Options' }).click();
  await expect(editor(page)).toContainText('Today');
  await tab(page, 'WireGuard').click();
  await field(page, 'Connection Name').fill('Work');
  await editor(page).getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(top(page).getByRole('switch', { name: 'Work' })).toBeChecked();

  await top(page).getByRole('button', { name: 'VPN Options' }).click();
  await editor(page).getByRole('button', { name: 'Remove VPN…' }).click();
  await page.getByRole('button', { name: 'Forget', exact: true }).click();
  await expect(top(page).getByText('Not set up')).toBeVisible();
});

test('Network: a peer is kept on Apply only, and its wrong fields turn red', async ({ page }) => {
  await open(page);
  await addWireGuard(page);
  const plus = editor(page).getByRole('button', { name: 'Add WireGuard peer' });
  const apply = page.locator('.popover').getByRole('button', { name: 'Apply' });
  await plus.click();
  await expect(editor(page)).toContainText('Unsaved peer');
  await expect(field(page, 'Endpoint')).toBeFocused();
  await page.keyboard.press('Escape'); // it is thrown away, and the window stays
  await expect(editor(page)).toContainText('No peers set up');

  await plus.click();
  await field(page, 'Endpoint').fill('10.0.0.1');
  await field(page, 'Public key').fill(KEY);
  await apply.click();
  await expect(field(page, 'Endpoint')).toHaveAttribute('aria-invalid', 'true');
  await expect(field(page, 'Public key')).not.toHaveAttribute('aria-invalid');
  await field(page, 'Endpoint').fill('10.0.0.1:51820');
  await apply.click();
  await expect(page.locator('.popover')).toHaveCount(0);
  await expect(editor(page)).toContainText('10.0.0.1:51820');
  await editor(page).getByRole('button', { name: 'Remove' }).click();
  await expect(editor(page)).toContainText('No peers set up');
});

const advanced = (page: Page) => page.locator('.gtk-dialog');
async function addPlugin(page: Page, kind: string) {
  await top(page).getByRole('button', { name: 'Add VPN' }).click();
  await editor(page).getByRole('button', { name: kind }).click();
  await tab(page, 'Identity').click();
}

test('Network: a PPTP VPN needs only a gateway, and Advanced keeps its changes on Apply only', async ({ page }) => {
  await open(page);
  await addPlugin(page, 'PPTP');
  const add = editor(page).getByRole('button', { name: 'Add', exact: true });
  await expect(add).toHaveAttribute('title', 'Invalid setting Identity: gateway');
  await field(page, 'Gateway').fill('vpn.example.com');
  await expect(add).toBeEnabled();
  // a password that is asked for takes no text
  await expect(field(page, 'Password')).toHaveAttribute('readonly', '');
  await editor(page).getByRole('button', { name: 'Ask for this password every time' }).click();
  await expect(page.getByRole('radio')).toHaveCount(4);
  await page.getByRole('radio', { name: 'Store the password only for this user' }).click();
  await field(page, 'Password').fill('secret');
  await expect(field(page, 'Password')).toHaveClass(/dots/);
  await editor(page).getByRole('checkbox', { name: 'Show password' }).click();
  await expect(field(page, 'Password')).not.toHaveClass(/dots/);

  const mppe = advanced(page).getByRole('checkbox', { name: 'Use Point-to-Point encryption (MPPE)' });
  const method = (name: string) => advanced(page).getByRole('option', { name, exact: true });
  for (const button of ['Cancel', 'Apply']) {
    await editor(page).getByRole('button', { name: 'Advanced…' }).click();
    await expect(mppe).not.toBeChecked();
    await mppe.click();
    // encryption greys the others out, but leaves them ticked
    await expect(method('PAP')).toHaveAttribute('aria-disabled', 'true');
    await expect(method('PAP')).toHaveAttribute('aria-selected', 'true');
    await expect(method('MSCHAP')).toHaveAttribute('aria-disabled', 'false');
    await advanced(page).getByRole('button', { name: button, exact: true }).click();
    await expect(advanced(page)).toHaveCount(0);
  }
  await add.click();
  await top(page).getByRole('button', { name: 'VPN Options' }).click();
  await tab(page, 'Identity').click();
  await expect(field(page, 'Gateway')).toHaveValue('vpn.example.com');
  await editor(page).getByRole('button', { name: 'Advanced…' }).click();
  await expect(mppe).toBeChecked();
  // without a method that can be encrypted the box is grey, and the others come back
  for (const name of ['MSCHAP', 'MSCHAPv2']) await method(name).locator('.tick').click();
  await expect(mppe).toBeDisabled();
  await expect(mppe).toBeChecked();
  await expect(method('PAP')).toHaveAttribute('aria-disabled', 'false');
});

test('Network: OpenVPN has four ways to sign in, and a static key has no TLS page in Advanced', async ({ page }) => {
  await open(page);
  await addPlugin(page, 'OpenVPN');
  await expect(field(page, 'Gateway')).toHaveAttribute('aria-invalid', 'true');
  await field(page, 'Gateway').fill('vpn.example.com');
  await expect(field(page, 'Gateway')).not.toHaveAttribute('aria-invalid');
  await expect(editor(page).getByRole('button', { name: 'Add', exact: true })).toHaveAttribute('title', 'Invalid setting Identity: ca: No certificate set');
  const pick = async (label: string, to: string, inside = editor(page)) => {
    await inside.getByRole('button', { name: label, exact: true }).click();
    await page.getByRole('menuitem', { name: to, exact: true }).click();
  };
  const press = (name: string) => advanced(page).getByRole('button', { name, exact: true }).click();
  await expect(editor(page).getByRole('button', { name: 'User private key' })).toBeDisabled();
  await pick('Type', 'Password');
  await expect(field(page, 'User name')).toBeVisible();
  await expect(editor(page).getByRole('button', { name: 'User private key' })).toHaveCount(0);

  await editor(page).getByRole('button', { name: 'Advanced…' }).click();
  const port = advanced(page).getByRole('spinbutton', { name: 'Use custom gateway port' });
  await expect(port).toBeDisabled();
  await advanced(page).getByRole('checkbox', { name: 'Use custom gateway port' }).click();
  await port.fill('443');
  await advanced(page).getByRole('tab', { name: 'TLS Authentication' }).click();
  await pick('Server Certificate Check', 'Verify name exactly', advanced(page));
  await expect(advanced(page).getByRole('button', { name: 'Apply', exact: true })).toBeDisabled();
  await field(page, 'Subject Match').fill('server');
  await advanced(page).getByRole('tab', { name: 'Security' }).click();
  const crl = (from: string) => advanced(page).getByRole('checkbox', { name: `Verify CRL from ${from}` });
  await crl('file').click();
  await crl('directory').click();
  await expect(crl('file')).not.toBeChecked();
  await press('Apply');

  await pick('Type', 'Static Key');
  await editor(page).getByRole('button', { name: 'Advanced…' }).click();
  await expect(port).toHaveValue('443');
  await expect(advanced(page).getByRole('tab')).toHaveText(['General', 'Security', 'Proxies', 'Misc']);
});

test('Network: a file that is no VPN is refused', async ({ page }) => {
  await open(page);
  await top(page).getByRole('button', { name: 'Add VPN' }).click();
  await expect(editor(page).locator('.titles')).toContainText(['OpenVPN', 'Point-to-Point Tunneling Protocol (PPTP)', 'WireGuard', 'Import from file…']);
  await editor(page).getByRole('button', { name: 'Import from file…' }).click();
  const file = (name: string) => page.getByRole('dialog', { name: 'Select file to import' }).getByRole('listbox', { name: 'Content' }).getByRole('option', { name, exact: true });
  await file('Documents').dblclick();
  await file('contact.md').dblclick();
  await expect(page.getByRole('alertdialog')).toContainText('The file “contact.md” could not be read');
  await expect(page.getByRole('alertdialog')).toContainText('Error: unknown PPTP file extension.');
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Invalid VPN configuration file' })).toBeVisible();
  await expect(editor(page)).toContainText('WireGuard');
});
