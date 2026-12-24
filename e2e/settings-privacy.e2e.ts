import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; close: (id: string) => void; windows: () => { id: string; app: string }[] } };
const launch = (page: Page, app: string, args?: unknown) => page.evaluate(([app, args]) => (window as unknown as Hooks).ubuntu.launch(app as string, args), [app, args]);
const settings = (page: Page) => page.locator('.window[data-app="settings"]');
/** The page on top: one pushed over another makes it inert. */
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const heading = (page: Page) => top(page).locator('.headerbar .title');
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.prefs.v1') ?? '{}'));
const recents = (page: Page): Promise<string[]> => page.evaluate(() => JSON.parse(localStorage.getItem('ubuntu.files.v1') ?? '{}').recents?.map((r: { path: string }) => r.path) ?? []);
const flip = (page: Page, name: string) => top(page).getByRole('switch', { name, exact: true }).click();
const row = (page: Page, name: RegExp) => top(page).getByRole('button', { name });
const choose = async (page: Page, name: RegExp, choice: string) => {
  await row(page, name).click();
  await page.getByRole('option', { name: choice, exact: true }).click();
};
const alert = (page: Page, name: string) => settings(page).getByRole('alertdialog', { name });
const files = (page: Page) => page.locator('.window[data-app="files"]');
const place = (page: Page, name: string) => files(page).getByRole('listbox', { name: 'Places' }).getByRole('option', { name, exact: true });

/** Settings may cover its Close button. */
async function closeFiles(page: Page) {
  await page.evaluate(() => {
    const { windows, close } = (window as unknown as Hooks).ubuntu;
    for (const w of windows()) if (w.app === 'files') close(w.id);
  });
  await expect(files(page)).toHaveCount(0);
}

async function logIn(page: Page) {
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
/** Settings on one of the pages inside Privacy & Security. */
async function open(page: Page, inner?: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/?test-apps');
  await logIn(page);
  await show(page, inner);
}
async function show(page: Page, inner?: string) {
  await launch(page, 'settings', { page: 'privacy' });
  await expect(heading(page)).toHaveText('Privacy & Security');
  if (!inner) return;
  await row(page, new RegExp(`^${inner}`)).click();
  await expect(heading(page)).toHaveText(inner);
}
async function powerMenu(page: Page, item: string) {
  await page.locator('.panel .status').click();
  await page.getByRole('button', { name: 'Power Off Menu' }).click();
  await page.getByRole('menuitem', { name: item }).click();
}
/** What the browser holds before the desktop starts. */
const before = (page: Page, key: string, value: unknown) =>
  page.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [key, JSON.stringify(value)]);

test('Privacy & Security: every page inside opens, and gives the focus back to its row', async ({ page }) => {
  await open(page);
  for (const name of ['Screen Lock', 'Location', 'File History & Trash', 'Telemetry', 'Connectivity', 'Cameras', 'Device Security']) {
    await row(page, new RegExp(`^${name}`)).click();
    await expect(heading(page)).toHaveText(name);
    await page.keyboard.press('Escape');
    await expect(heading(page)).toHaveText('Privacy & Security');
    await expect(row(page, new RegExp(`^${name}`))).toBeFocused();
  }
});

test('Screen Lock: its delay is the one of the Power page, and the lock delay waits for the lock', async ({ page }) => {
  await open(page, 'Screen Lock');
  await choose(page, /^Blank Screen Delay/, '8 minutes');
  await choose(page, /^Automatic Screen Lock Delay/, '30 seconds');
  expect(await saved(page)).toMatchObject({ blank: true, blankDelay: 480, lockDelay: 30 });
  await flip(page, 'Automatic Screen Lock');
  await expect(row(page, /^Automatic Screen Lock Delay/)).toBeDisabled();
  await choose(page, /^Blank Screen Delay/, 'Never');
  expect(await saved(page)).toMatchObject({ blank: false, blankDelay: 480, autoLock: false });
});

test('Screen Lock: without its switch, waking from Suspend shows the desktop again', async ({ page }) => {
  await open(page, 'Screen Lock');
  await flip(page, 'Lock Screen on Suspend');
  await powerMenu(page, 'Suspend');
  await expect(page.locator('.suspended')).toBeVisible();
  await page.keyboard.press('a');
  await expect(page.locator('.suspended')).toHaveCount(0);
  await expect(page.locator('.lock')).toHaveCount(0);
  await expect(heading(page)).toHaveText('Screen Lock');
});

test('File History: off, the next Files window has no Recent, and the next file opened empties the list', async ({ page }) => {
  await open(page, 'File History & Trash');
  await launch(page, 'files');
  await place(page, 'Documents').click();
  await files(page).getByRole('option', { name: 'about.md' }).dblclick();
  await expect.poll(() => recents(page)).toEqual(['/home/ubuntu/Documents/about.md']);
  await launch(page, 'settings');
  await flip(page, 'File History');
  await expect(place(page, 'Recent')).toHaveCount(1);
  expect(await recents(page)).toHaveLength(1);
  await closeFiles(page);
  await launch(page, 'files', { path: '/home/ubuntu/Documents' });
  await expect(place(page, 'Recent')).toHaveCount(0);
  await files(page).getByRole('option', { name: 'skills.md' }).dblclick();
  await expect.poll(() => recents(page)).toEqual([]);
});

test('File History: a shorter duration drops old files at the next write, and Clear History asks first', async ({ page }) => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  await before(page, 'ubuntu.files.v1', { recents: [{ path: '/home/ubuntu/Documents/skills.md', at: at(0.5) }, { path: '/home/ubuntu/Documents/about.md', at: at(5) }] });
  await open(page, 'File History & Trash');
  await launch(page, 'files');
  await place(page, 'Recent').click();
  const listed = files(page).locator('.content').getByRole('option');
  await expect(listed).toHaveCount(2);
  await launch(page, 'settings');
  await choose(page, /^File History Duration/, '1 day');
  await expect(listed).toHaveCount(2);
  await page.locator('.dock .tile[data-app="files"]').click(); // the window that is open, not a second one
  await listed.filter({ hasText: 'skills.md' }).dblclick();
  await expect(listed).toHaveCount(1);
  await launch(page, 'settings');
  await row(page, /^Clear History…/).click();
  await alert(page, 'Clear File History?').getByRole('button', { name: 'Cancel' }).click();
  await expect(listed).toHaveCount(1);
  await row(page, /^Clear History…/).click();
  await alert(page, 'Clear File History?').getByRole('button', { name: 'Clear History' }).click();
  await expect(listed).toHaveCount(0);
});

test('the Trash: emptied by hand after a question, and by itself once a file is old enough', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T09:15:00Z') });
  await open(page, 'File History & Trash');
  // A removed file stays in the saved changes as null.
  const inTrash = () => page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('ubuntu.fs.v1') ?? '{}')).filter(([p, node]) => node && p.includes('/Trash/files/')));
  const discard = async (name: string) => {
    await launch(page, 'files', { path: '/home/ubuntu/Documents' });
    await files(page).getByRole('option', { name }).click();
    await page.keyboard.press('Delete');
    await expect(files(page).getByRole('option', { name })).toHaveCount(0);
    await closeFiles(page);
  };
  await discard('about.md');
  await expect.poll(async () => (await inTrash()).length).toBe(1);
  await row(page, /^Empty Trash…/).click();
  await expect(alert(page, 'Empty all items from Trash?')).toContainText('All items in the Trash will be permanently deleted.');
  // The two buttons need more than 300px, so they are stacked, the last on top.
  const [cancel, empty] = ['Cancel', 'Empty Trash'].map((name) => alert(page, 'Empty all items from Trash?').getByRole('button', { name }));
  expect((await cancel.boundingBox())!.y - (await empty.boundingBox())!.y).toBeCloseTo(56, 0);
  await empty.click();
  await expect.poll(async () => (await inTrash()).length).toBe(0);

  await discard('skills.md');
  await expect.poll(async () => (await inTrash()).length).toBe(1);
  await flip(page, 'Automatically Empty Trash');
  await choose(page, /^Automatic Deletion Period/, '1 hour');
  expect(await inTrash()).toHaveLength(1);
  await page.clock.fastForward('02:00:00');
  await expect.poll(async () => (await inTrash()).length).toBe(0);
});

test('Telemetry: errors are reported by hand at first, and the report tells of the invented computer', async ({ page }) => {
  await open(page, 'Telemetry');
  await expect(row(page, /^Send error reports to Canonical/)).toContainText('Manual');
  await choose(page, /^Send error reports to Canonical/, 'Never');
  await flip(page, 'Send a system report every month');
  expect(await saved(page)).toMatchObject({ errorReports: 'never', monthlyReport: true, upgradeReport: false });
  await row(page, /^Show Report/).click();
  const report = page.getByRole('dialog', { name: 'System Report' });
  const { systemInfo } = JSON.parse(await report.locator('pre').innerText());
  expect(systemInfo.hardware.cpu.name).toBe('Intel(R) Core(TM) Ultra 7 155H');
  expect(systemInfo.software.timezone).toBe('IST');
  await report.getByRole('button', { name: '~/.cache/ubuntu-insights' }).click();
  await expect(files(page)).toBeVisible();
  await launch(page, 'settings');
  await report.getByRole('button', { name: 'Close' }).click();
  await expect(report).toHaveCount(0);
});

test('Device Security: checks for 1.5 seconds, then two cards, and a report to copy', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install({ time: new Date('2026-12-24T09:15:00Z') });
  await open(page);
  await page.clock.pauseAt(new Date('2026-12-24T09:20:00Z'));
  await launch(page, 'settings', { page: 'system' });
  await launch(page, 'settings', { page: 'privacy' });
  await row(page, /^Device Security/).click();
  await expect(top(page).getByRole('img', { name: 'Loading' })).toBeVisible();
  await page.clock.runFor(1500);
  await expect(top(page).getByRole('img', { name: 'Loading' })).toHaveCount(0);
  await expect(top(page).getByText('No Events')).toBeVisible();
  await row(page, /^Protected/).click();
  const dialog = settings(page).getByRole('dialog', { name: 'Protected' });
  await expect(dialog).toContainText('This device passes current security tests.');
  await dialog.getByRole('button', { name: 'Copy Technical Report' }).click();
  await expect(dialog.getByText('Report copied to clipboard')).toBeVisible();
  await expect(dialog.locator('.toast')).toHaveCSS('background-color', 'rgba(29, 29, 29, 0.976)'); // Yaru's, not GNOME's grey
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Device Security Report\n=+\n\nReport details\n {2}Date generated: +2026-12-24 14:50:/);
  await page.keyboard.press('Escape');
  await row(page, /^Secure Boot is Active/).click();
  await expect(settings(page).getByRole('dialog', { name: 'Secure Boot is Active' }).getByRole('button', { name: 'Copy Technical Report' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await top(page).getByRole('button', { name: 'About Device Security' }).click();
  await expect(settings(page).getByRole('dialog', { name: 'About Device Security' })).toContainText('Device security is just one aspect of security');
});
