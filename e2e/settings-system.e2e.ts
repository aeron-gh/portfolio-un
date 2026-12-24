import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-US' });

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
  const logo = top(page).getByRole('img', { name: 'Ubuntu' }); // the hidden one has no role
  await expect(logo).toHaveAttribute('src', /ubuntu-logo-text\./);
  await page.evaluate(() => (document.documentElement.dataset.style = 'dark'));
  await expect(logo).toHaveAttribute('src', /ubuntu-logo-text-dark\./);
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

const clock = (page: Page) => page.locator('.panel .clock').first();
const flip = (page: Page, name: string) => top(page).getByRole('switch', { name, exact: true }).click();
const row = (page: Page, name: RegExp) => top(page).getByRole('button', { name });

test('Date & Time: the top bar shows the parts that are switched on, and the login screen keeps its own', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T09:15:00Z') }); // Thursday, 14:45 in Kolkata
  await open(page, 'datetime');
  await top(page).getByRole('radio', { name: '24-hour' }).click();
  await expect(clock(page)).toHaveText(/^Dec 24\u200214:45$/);
  await flip(page, 'Week Day');
  await expect(clock(page)).toHaveText(/^Thu Dec 24\u200214:45$/);
  await flip(page, 'Seconds');
  await expect(clock(page)).toHaveText(/^Thu Dec 24\u200214:45:\d\d$/);
  await flip(page, 'Date');
  await expect(clock(page)).toHaveText(/^Thu 14:45:\d\d$/);
  await top(page).getByRole('radio', { name: 'AM / PM' }).click();
  await expect(clock(page)).toHaveText(/^Thu\s+2:45:\d\d\sPM$/);
  await page.reload();
  await expect(page.locator('.gdm-user')).toBeVisible();
  await expect(clock(page)).toHaveText(/^Dec 24\u2002\s*2:4\d\sPM$/);
});

test('Date & Time: another time zone moves the clock, the calendar and the Terminal', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T18:15:00Z') }); // the 25th in Tokyo, still the 24th in Kolkata
  await open(page, 'datetime');
  const zone = row(page, /^Time Zone/);
  await expect(zone).toContainText('IST (Kolkata, India)');
  await zone.click();
  const dialog = page.getByRole('dialog', { name: 'Select Time Zone' });
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await page.keyboard.type('japan');
  await expect(dialog.locator('.scroller button')).toHaveText([/Tokyo.*Japan.*UTC\+0900.*Fri/]);
  await dialog.locator('.scroller button').click();
  await expect(dialog).toHaveCount(0);
  await expect(zone).toContainText('JST (Tokyo, Japan)');
  await expect(clock(page)).toHaveText(/^Dec 25/);
  await page.locator('[data-panel-button="date-menu"]').click();
  await expect(page.locator('.day.today')).toHaveText('25');
  await page.keyboard.press('Escape');
  await launch(page, 'terminal');
  await page.keyboard.type('date');
  await page.keyboard.press('Enter');
  await expect(page.locator('.window[data-app="terminal"]')).toContainText(/Fri Dec 25 03:1\d:\d\d AM JST 2026/);
});

test('Date & Time: an automatic time zone needs Location, is the one the visitor is in, and cannot be chosen', async ({ page }) => {
  await open(page, 'datetime');
  const zone = row(page, /^Time Zone/);
  await zone.click();
  await page.keyboard.type('tokyo');
  await page.getByRole('dialog', { name: 'Select Time Zone' }).getByRole('button', { name: /^Tokyo/ }).click();
  await expect(zone).toContainText('Tokyo');
  await flip(page, 'Automatic Time Zone');
  await expect(zone).toContainText('Tokyo');
  await expect(zone).toBeEnabled();
  await launch(page, 'settings', { page: 'privacy' });
  await row(page, /^Location/).click();
  await flip(page, 'Automatic Device Location');
  await launch(page, 'settings', { page: 'datetime' });
  await expect(zone).toContainText('Kolkata');
  await expect(zone).toBeDisabled();
  await flip(page, 'Automatic Time Zone');
  await expect(zone).toBeEnabled();
});

test('Date & Time: the clock can be set by hand once it is not automatic, and network time puts it right', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-31T09:15:00Z') });
  await open(page, 'datetime');
  await top(page).getByRole('radio', { name: '24-hour' }).click();
  const time = row(page, /^Date & Time/);
  await expect(time).toBeDisabled();
  await flip(page, 'Automatic Date & Time');
  await expect(time).toContainText('31 December 2026, 14:45');
  await time.click();
  const dialog = page.getByRole('dialog', { name: 'Date & Time' });
  const digits = dialog.getByRole('textbox', { name: 'Time' });
  await expect(digits).toBeFocused();
  expect(await digits.evaluate((e: HTMLInputElement) => [e.selectionStart, e.selectionEnd])).toEqual([0, 5]);
  await page.keyboard.press('ArrowUp'); // all is selected, and the cursor is behind the minutes
  await expect(digits).toHaveValue('14 46');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  await page.keyboard.type('29'); // no hour 29, so 23
  await expect(digits).toHaveValue('23 45');
  await page.keyboard.type('07');
  await expect(digits).toHaveValue('23 07');
  await page.keyboard.press('ArrowDown'); // the cursor is on the minutes
  await expect(digits).toHaveValue('23 06');
  await dialog.getByRole('button', { name: 'Increment Hour' }).click();
  await expect(digits).toHaveValue('00 06');
  await dialog.getByRole('button', { name: 'Month' }).click();
  await page.getByRole('option', { name: 'February' }).click();
  await expect(dialog.getByRole('spinbutton', { name: 'Day' })).toHaveValue('28'); // there is no 31 February
  await expect(clock(page)).toHaveText(/^Feb 28\u200200:06$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await flip(page, 'Automatic Date & Time');
  await expect(clock(page)).toHaveText(/^Dec 31\u200214:4\d$/);
});

test('Date & Time: the calendar starts its week on the day chosen, and shows the week numbers', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T09:15:00Z') });
  await open(page, 'datetime');
  await flip(page, 'Week Numbers');
  // With Sunday first, a row's first day still belongs to the week before.
  for (const [first, letters] of [['Sunday', 'SMTWTFS'], ['Monday', 'MTWTFSS']]) {
    await top(page).getByRole('button', { name: 'First Day of the Week' }).click();
    await page.getByRole('option', { name: first }).click();
    await page.locator('[data-panel-button="date-menu"]').click();
    await expect(page.locator('.day-heading')).toHaveText([...letters]);
    await expect(page.locator('.week')).toHaveText(['49', '50', '51', '52', '53', '01']);
    if (first === 'Sunday') await page.keyboard.press('Escape');
  }
  const [week, day] = [await page.locator('.week').nth(3).boundingBox(), await page.locator('.day.today').boundingBox()];
  expect(Math.abs(week!.y + week!.height / 2 - day!.y - day!.height / 2)).toBeLessThan(1); // in the row of today, the 24th
});
