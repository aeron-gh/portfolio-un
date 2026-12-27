import { expect, test, type Locator, type Page } from '@playwright/test';
import snapshot from '../src/data/github.snapshot.json' with { type: 'json' };

// The address a web row opens, read from the page check that Firefox then asks for
async function opens(page: Page, row: Locator): Promise<string | null> {
  await page.route('**/api/page?*', (r) => r.fulfill({ json: { url: '', error: 'dnsNotFound' } })); // no test goes online
  const asked = page.waitForRequest('**/api/page?*');
  await row.dispatchEvent('click'); // clicks even once Firefox covers the dialog
  return new URL((await asked).url()).searchParams.get('url');
}

async function openAppCenter(page: Page) {
  await page.route('https://github.com/**', (r) => r.abort()); // avatars: the tests never touch the network
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.getByRole('navigation', { name: 'Dock' }).getByRole('button', { name: 'App Center' }).click();
  const win = page.getByRole('dialog', { name: 'App Center' });
  await expect(win).toBeVisible();
  return win;
}

test('Explore: the Featured banner, the cards it leaves out, and every category', async ({ page }) => {
  const win = await openAppCenter(page);
  await expect(win.getByRole('button', { name: 'Explore' })).toHaveAttribute('aria-current', 'page');
  await expect(win.getByText('Featured Snaps')).toBeVisible();
  // the banner shows the first three featured apps, so the cards start with the fourth
  const banner = win.locator('.banner').first();
  await expect(banner.getByRole('button', { name: 'P4 compiler' })).toBeVisible();
  await expect(win.locator('.grid').first().locator('.card .name')).toHaveText([
    'Partlore', 'Opentrail', 'gh-watch', 'Ubuntu in the browser', 'MandiPlus Bolo', 'ICPC India Team Finder',
  ]);
  await expect(win.locator('.category')).toHaveCount(20);
  // a missing avatar is drawn as the placeholder icon
  await expect(win.locator('.card').first().locator('.placeholder')).toBeVisible();
});

test('an app page: Install runs to 100%, then Open and Uninstall; Manage lists it, and a reload keeps it', async ({ page }) => {
  const win = await openAppCenter(page);
  await win.locator('.banner').first().getByRole('button', { name: 'Thanos' }).click();
  await expect(win.getByRole('heading', { name: 'Thanos', level: 1 })).toBeVisible();
  await expect(win.getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(win.locator('.info')).toContainText('Merged pull requests');
  await win.getByRole('button', { name: 'Install' }).click();
  await expect(win.getByText('Installing')).toBeVisible();
  await expect(win.getByRole('button', { name: 'Open' })).toBeVisible({ timeout: 10_000 });
  await expect(win.getByRole('button', { name: 'Uninstall' })).toBeVisible();

  await win.getByRole('button', { name: 'Manage' }).click();
  await expect(win.getByText('No updates available. Your applications are all up to date.')).toBeVisible();
  const row = win.getByRole('list', { name: 'Installed apps' }).getByRole('listitem');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Thanos');
  await expect(row).toContainText('Updated 0 days ago');

  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await page.getByRole('navigation', { name: 'Dock' }).getByRole('button', { name: 'App Center' }).click();
  await page.getByRole('dialog', { name: 'App Center' }).getByRole('button', { name: 'Manage' }).click();
  await expect(page.getByRole('list', { name: 'Installed apps' }).getByRole('listitem')).toHaveCount(1);
});

test('an open source page lists every merged pull request, by repo', async ({ page }) => {
  const win = await openAppCenter(page);
  await win.locator('.banner').first().getByRole('button', { name: 'Volcano & Kthena' }).click();
  const [kthena, volcano] = ['kthena', 'volcano'].map((r) => snapshot.perRepo[`volcano-sh/${r}` as keyof typeof snapshot.perRepo]);
  await expect(win.getByText(`Merged pull requests in volcano-sh/kthena (${kthena}):`)).toBeVisible();
  await expect(win.locator('.description li')).toHaveCount(kthena + volcano);
  const popup = page.waitForEvent('popup');
  await win.getByRole('button', { name: /^#5679 / }).click();
  expect((await popup).url()).toBe('https://github.com/volcano-sh/volcano/pull/5679');
});

test('Cancel stops an install, and Open opens the project in a new tab', async ({ page }) => {
  const win = await openAppCenter(page);
  await win.locator('.banner').first().getByRole('button', { name: 'P4 compiler' }).click();
  await win.getByRole('button', { name: 'Install', exact: true }).click();
  await win.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(win.getByRole('button', { name: 'Install', exact: true })).toBeVisible();
  await win.getByRole('button', { name: 'Install', exact: true }).click();
  const popup = page.waitForEvent('popup');
  await win.getByRole('button', { name: 'Open', exact: true }).click({ timeout: 10_000 });
  expect((await popup).url()).toBe('https://github.com/p4lang/p4c');
});

test('search: Enter shows the results, Back returns, and no match says so', async ({ page }) => {
  const win = await openAppCenter(page);
  const field = win.getByRole('textbox', { name: 'Search for apps' });
  await page.keyboard.press('Control+f');
  await expect(field).toBeFocused();
  await field.fill('kubernetes scheduler');
  await page.keyboard.press('Enter');
  await expect(win.getByRole('heading', { name: 'Results for "kubernetes scheduler"' })).toBeVisible();
  await expect(win.locator('.card .name')).toHaveText(['Volcano & Kthena']);
  await win.getByRole('button', { name: 'Back' }).click();
  await expect(win.getByText('Featured Snaps')).toBeVisible();
  await field.fill('cobol');
  await page.keyboard.press('Enter');
  await expect(win.getByText('No results found for "cobol"')).toBeVisible();
  await expect(win.getByText('Try using different or more general keywords')).toBeVisible();
});

test('categories: Games from the pane, and an empty one from Explore', async ({ page }) => {
  const win = await openAppCenter(page);
  await win.getByRole('navigation', { name: 'App Center' }).getByRole('button', { name: 'Games' }).click();
  await expect(win.getByRole('heading', { name: 'Games', level: 1 })).toBeVisible();
  await expect(win.locator('.card .name')).toHaveText(['TicTacToe']);
  await expect(win.getByRole('button', { name: 'Back' })).toHaveCount(0); // the pane starts a page; nothing to go back to
  await win.getByRole('button', { name: 'Explore' }).click();
  await win.locator('.category', { hasText: 'Science' }).click();
  await expect(win.getByText('Sorry, we couldn’t find any packages in this category')).toBeVisible();
  await expect(win.getByRole('button', { name: 'Back' })).toBeVisible();
});

test('About: the name, the community link and the copyright', async ({ page }) => {
  const win = await openAppCenter(page);
  await win.getByRole('button', { name: 'About', exact: true }).click();
  await expect(win.getByRole('heading', { name: 'App Center' })).toBeVisible();
  await expect(win.getByText(/Canonical Ltd\./)).toBeVisible();
  expect(await opens(page, win.getByRole('button', { name: 'Find us on GitHub' }))).toBe('https://github.com/ubuntu/app-center');
});
