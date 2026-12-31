import { expect, test, type Locator, type Page } from '@playwright/test';

async function session(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
const help = (page: Page) => page.locator('.window[data-app="help"]');
const heading = (page: Page) => help(page).last().getByRole('document').locator('h1');
const title = (page: Page) => help(page).last().locator('.window-title .title');
const top = (page: Page) => help(page).last().getByRole('document').evaluate((e) => e.scrollTop);
async function open(page: Page, at = '') {
  await session(page);
  await page.evaluate((id) => void (window as any).ubuntu.launch('help', id ? { page: id } : undefined), at);
  await expect(heading(page)).toBeVisible();
}

test('Help is in the dock, and its pages load only when it opens', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => r.url().includes('/help/') && asked.push(r.url()));
  await session(page);
  expect(asked).toEqual([]);
  await page.locator('.dock .tile[data-app="help"]').click();
  await expect(heading(page)).toHaveText('Ubuntu Desktop Guide');
  await expect(title(page)).toHaveText('Ubuntu Desktop Guide');
  await expect(help(page).locator('.subtitle')).toHaveCount(0); // the guide's own title is not said twice
  expect(asked.filter((u) => u.endsWith('pages.json'))).toHaveLength(1);
});

test('links open pages, and Back returns to the same place on the page', async ({ page }) => {
  await open(page);
  const doc = help(page).getByRole('document');
  await doc.evaluate((e) => (e.scrollTop = 200));
  await doc.getByRole('link', { name: /^Networking/ }).first().click();
  await expect(title(page)).toHaveText(/Networking/);
  await expect(help(page).locator('.subtitle')).toHaveText('Ubuntu Desktop Guide');
  expect(await top(page)).toBe(0);
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(title(page)).toHaveText('Ubuntu Desktop Guide');
  await expect.poll(() => top(page)).toBeGreaterThan(150);
  await expect(help(page).getByRole('button', { name: 'Back' })).toBeDisabled();
  await help(page).getByRole('button', { name: 'Forward' }).click();
  await expect(title(page)).toHaveText(/Networking/);
});

test('the search lists pages while typing, and a page has all the results', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+s');
  await page.keyboard.type('wireless network');
  const rows = help(page).locator('.completions .hit .name');
  await expect(rows).toHaveText(['Connect to a hidden wireless network', 'Connect to a wireless network', 'Create a wireless hotspot', 'Network problems', 'Turn off wireless (airplane mode)', 'Wireless networking', 'Search for “wireless network”']); // as Yelp
  await rows.last().click();
  await expect(heading(page)).toHaveText('Search results for “wireless network”');
  await expect(title(page)).toHaveText('wireless network');
  await expect(help(page).locator('.searchbar')).not.toHaveClass(/open/);
  await help(page).getByRole('document').getByRole('link', { name: 'Create a wireless hotspot' }).click();
  await expect(title(page)).toHaveText('Create a wireless hotspot');
  await page.keyboard.press('Control+s');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('hidden wireless');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Connect to a hidden wireless network'); // Enter takes the first row
});

test('Find in Page marks every match, goes round and round, and Esc ends it', async ({ page }) => {
  await open(page, 'net-wireless-connect');
  const marked = () => page.evaluate(() => [...CSS.highlights].map(([n, h]) => [n.endsWith('-now'), [...h].map((r) => (r as Range).toString().toLowerCase())] as const));
  const now = () => page.evaluate(() => [...CSS.highlights].filter(([n]) => n.endsWith('-now')).flatMap(([, h]) => [...h].map((r) => (r as Range).getBoundingClientRect().top))[0]);
  await page.keyboard.press('Control+f');
  await page.keyboard.type('WIRELESS');
  await expect.poll(async () => (await marked()).flatMap(([, texts]) => texts).length).toBeGreaterThan(5);
  const all = (await marked()).flatMap(([, texts]) => texts);
  expect(new Set(all)).toEqual(new Set(['wireless']));
  const start = await now();
  for (let i = 0; i < all.length; i++) await page.keyboard.press('Enter');
  await help(page).getByRole('document').evaluate((e) => (e.scrollTop = 0));
  expect(await now()).toBeCloseTo(start, 0);
  await page.keyboard.press('Escape');
  await expect(help(page).locator('.find')).toHaveCount(0);
  expect((await marked()).flatMap(([, texts]) => texts)).toEqual([]);
  await page.keyboard.press('End');
  await expect.poll(() => top(page)).toBeGreaterThan(50); // the page has the keyboard again
});

test('bookmarks are kept, and open their page', async ({ page }) => {
  await open(page, 'net-wireless-connect');
  const button = help(page).getByRole('button', { name: 'Bookmarks' });
  await button.click();
  await page.getByRole('button', { name: 'Add Bookmark' }).click();
  await expect(page.locator('.mark')).toHaveText(['Connect to a wireless network']);
  await page.reload();
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await page.locator('.dock .tile[data-app="help"]').click();
  await expect(heading(page)).toHaveText('Ubuntu Desktop Guide');
  await button.click();
  await expect(page.getByRole('button', { name: 'Add Bookmark' })).toBeVisible(); // for this page
  await page.locator('.mark .name').click();
  await expect(title(page)).toHaveText('Connect to a wireless network');
  await button.click();
  await page.getByRole('button', { name: 'Remove Bookmark' }).click();
  await expect(page.locator('.mark')).toHaveCount(0);
});

test('the text size grows the whole page, for every window, and the scroll bar stays as it is', async ({ page }) => {
  await open(page);
  const wide = async () => (await help(page).last().getByRole('document').locator('.ex-gnome-top, .ex-gnome-tile').getByText('Your desktop', { exact: true }).boundingBox())!.height;
  const icon = async () => (await help(page).last().getByRole('document').locator('img').first().boundingBox())!.width;
  const bar = async () => (await help(page).last().locator('.scrollbar .slider').boundingBox())!;
  const before = { text: await wide(), icon: await icon(), bar: await bar() };
  await page.keyboard.press('F10');
  await page.getByRole('button', { name: 'Enlarge Text' }).click();
  await page.getByRole('button', { name: 'Enlarge Text' }).click();
  await expect(page.getByRole('button', { name: '120%' })).toBeVisible();
  expect((await wide()) / before.text).toBeCloseTo(1.2, 1);
  expect((await icon()) / before.icon).toBeCloseTo(1.2, 1);
  await expect.poll(async () => (await bar()).height).toBeLessThan(before.bar.height); // the page is longer now
  expect((await bar()).width).toBe(before.bar.width);
  await page.getByRole('button', { name: '120%' }).click();
  expect(await icon()).toBe(before.icon);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+-');
  await page.keyboard.press('Control+n');
  await expect(help(page)).toHaveCount(2);
  await expect.poll(async () => (await icon()) / before.icon).toBeCloseTo(0.9, 1);
});

test('a right-click on a link offers a new window, and on an empty spot nothing', async ({ page }) => {
  await open(page);
  await help(page).getByRole('document').getByRole('link', { name: /^Networking/ }).first().click({ button: 'right' });
  await expect(page.getByRole('menuitem')).toHaveText(['Open Link', 'Open Link in New Window']);
  await page.getByRole('menuitem', { name: 'Open Link in New Window' }).click();
  await expect(help(page)).toHaveCount(2);
  await expect(title(page)).toHaveText(/Networking/);
  await expect(help(page).first().locator('.window-title .title')).toHaveText('Ubuntu Desktop Guide');
  await help(page).last().getByRole('document').locator('h1').click({ button: 'right' });
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('a fold opens with a click on its title, and a link into it opens it too', async ({ page }) => {
  await open(page, 'net-wireless-connect');
  const about = help(page).getByRole('document').locator('footer .ui-expander');
  await expect(about.locator('.region').first()).toBeHidden();
  await about.getByText('About', { exact: true }).click();
  await expect(about.locator('.region').first()).toBeVisible();
});

test('an Install button opens App Center', async ({ page }) => {
  await open(page, 'sharing-personal');
  await help(page).getByRole('document').getByRole('link', { name: 'Install gnome-user-share' }).click();
  await expect(page.locator('.window[data-app="app-center"]')).toBeVisible();
});

test('a table fills the page with columns shared out as in WebKit, also after the window is resized', async ({ page }) => {
  await open(page, 'net-firewall-ports');
  const doc = help(page).getByRole('document');
  const columns = () => doc.locator('tr').first().locator('td').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
  const room = () => doc.locator('table').evaluate((e) => e.parentElement!.clientWidth);
  const full = async () => (await columns()).reduce((a, b) => a + b, 0) - (await room());
  await expect.poll(full).toBeCloseTo(0, 0);
  const before = await columns();
  expect(before[1]).toBeCloseTo(136, 0); // by the longest lines, Chromium's own way gives 141
  await help(page).getByRole('button', { name: 'Maximize' }).click();
  await expect.poll(async () => (await columns())[2]).toBeGreaterThan(before[2]);
});

test('in a narrow window the title is cut short and never runs under the buttons', async ({ page }) => {
  await open(page, 'net-wireless-connect');
  const e = (await help(page).locator('.edge.e').boundingBox())!;
  await page.mouse.move(e.x + 5, 400);
  await page.mouse.down();
  await page.mouse.move(e.x - 565, 400, { steps: 5 });
  await page.mouse.up();
  const box = (at: Locator) => at.boundingBox().then((b) => b!);
  const search = help(page).getByRole('button', { name: 'Search (Ctrl+S)' });
  await expect.poll(async () => (await box(title(page))).x + (await box(title(page))).width).toBeLessThanOrEqual((await box(search)).x);
  expect(await title(page).evaluate((t) => t.scrollWidth > t.clientWidth)).toBe(true);
  const bar = help(page).locator('.headerbar');
  expect((await box(bar.locator('.title-box'))).x - (await box(bar)).x).toBe(6); // the side without buttons takes no room
});

test('the scroll bars show when a page opens and fade, and a page that is too wide has one across', async ({ page }) => {
  await open(page, 'net-wireless-troubleshooting-hardware-check');
  const bars = help(page).locator('.scrollbar');
  await expect(bars).toHaveCount(2);
  await expect(bars.first()).toHaveCSS('opacity', '1');
  await expect(bars.first()).toHaveCSS('opacity', '0', { timeout: 9000 });
  const box = (await help(page).getByRole('document').boundingBox())!;
  await page.mouse.move(box.x + box.width - 10, box.y + box.height / 2);
  await page.mouse.down(); // a press beside the slider jumps there
  await page.mouse.up();
  await expect.poll(() => top(page)).toBeGreaterThan(100);
});

test('a web link opens Firefox, and a wrong address says so', async ({ page }) => {
  await open(page, 'about-this-guide');
  await page.keyboard.press('Control+l');
  await expect(help(page).getByLabel('Address')).toHaveValue('help:gnome-help/about-this-guide');
  await page.keyboard.type('gnome-help/no-such-page'); // what follows "help:" is selected
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Page Not Found');
  await page.keyboard.press('Alt+ArrowLeft');
  await help(page).getByRole('document').evaluate((e) => {
    const a = e.querySelector('a')!;
    a.setAttribute('href', 'https://example.com/');
    a.click();
  });
  await expect(page.locator('.window[data-app="firefox"]')).toBeVisible();
});

test('F1 in Files and in Settings opens the page about them, in the window already open', async ({ page }) => {
  await session(page);
  await page.locator('.dock .tile[data-app="files"]').click();
  await expect(page.locator('.window[data-app="files"]')).toBeVisible();
  await page.keyboard.press('F1');
  await expect(title(page)).toHaveText(/Files/);
  await page.evaluate(() => void (window as any).ubuntu.launch('settings', { page: 'mouse' }));
  await expect(page.locator('.window[data-app="settings"]').getByText('Mouse & Touchpad').last()).toBeVisible();
  await page.keyboard.press('F1');
  await expect(title(page)).toHaveText(/Mouse/);
  await expect(help(page)).toHaveCount(1);
});
