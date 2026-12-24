import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string>; close: (id: string) => void; windows: () => { id: string; app: string }[] } };
const settings = (page: Page) => page.locator('.window[data-app="settings"]').first();
const top = (page: Page) => settings(page).locator('.panel:not([inert])');
const provider = (page: Page, id: string) => top(page).locator(`[data-provider="${id}"]`);
const order = (page: Page) => top(page).locator('[data-provider]').evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset.provider));
/** The apps with results in the Overview, from the top. */
const sections = (page: Page) => page.locator('.search-results section').evaluateAll((list) => list.map((s) => s.getAttribute('aria-label')));
const section = (page: Page, name: string) => page.locator(`.search-results section[aria-label="${name}"]`);
const rows = (page: Page, name: string) => section(page, name).locator('.list-search-result');

async function logIn(page: Page, query = '?test-apps') {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/desktop/${query}`);
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}
async function open(page: Page) {
  await logIn(page);
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'search' }));
  await expect(provider(page, 'settings')).toBeVisible();
}
async function ask(page: Page, text: string) {
  if (!(await page.locator('input.search-entry').count())) await page.getByRole('button', { name: 'Activities' }).click();
  await page.locator('input.search-entry').fill(text);
}
const leave = async (page: Page) => {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('input.search-entry')).toHaveCount(0);
};
const move = async (page: Page, id: string, item: string) => {
  await provider(page, id).getByRole('button', { name: 'View More' }).click();
  await page.getByRole('menuitem', { name: item }).click();
};

test('Search: the list is the order of the results in the Overview, and a switch takes an app out', async ({ page }) => {
  await open(page);
  expect(await order(page)).toEqual(['settings', 'files', 'app-center', 'firefox']);
  await ask(page, 'documents');
  await expect.poll(() => sections(page)).toEqual(['Files', 'Firefox']);
  await ask(page, 'power');
  await expect.poll(() => sections(page)).toEqual(['Settings', 'Firefox']);
  await ask(page, 'desktop');
  await expect.poll(() => sections(page)).toEqual(['Settings', 'Files', 'Firefox']);
  await leave(page);
  await move(page, 'settings', 'Move Down');
  expect(await order(page)).toEqual(['files', 'settings', 'app-center', 'firefox']);
  await ask(page, 'desktop');
  await expect.poll(() => sections(page)).toEqual(['Files', 'Settings', 'Firefox']);
  await leave(page);
  await provider(page, 'settings').click();
  await expect(provider(page, 'settings').getByRole('switch')).not.toBeChecked();
  await provider(page, 'firefox').getByRole('switch').click();
  await ask(page, 'desktop');
  await expect.poll(() => sections(page)).toEqual(['Files']);
  await page.locator('input.search-entry').fill('xyz');
  await expect(page.locator('.search-statustext')).toHaveText('Searching'); // App Center is asked half a second later
  await expect(page.locator('.search-statustext')).toHaveText('No results');
});

test('Search: the first row cannot move up nor the last one down, and a dragged row takes the place it is dropped on', async ({ page }) => {
  await open(page);
  await provider(page, 'settings').getByRole('button', { name: 'View More' }).click();
  await expect(page.getByRole('menuitem', { name: 'Move Up' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await provider(page, 'firefox').getByRole('button', { name: 'View More' }).click();
  await expect(page.getByRole('menuitem', { name: 'Move Down' })).toBeDisabled();
  await page.keyboard.press('Escape');
  const at = async (id: string) => {
    const b = (await provider(page, id).boundingBox())!;
    return { x: b.x + 120, y: b.y + b.height / 2 };
  };
  const [from, to] = [await at('firefox'), await at('files')];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y - 20, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await expect(provider(page, 'files')).toHaveClass(/over/);
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(['settings', 'firefox', 'files', 'app-center']);
  await expect(page.locator('.search-row-picture')).toHaveCount(0);
  await expect(provider(page, 'firefox').getByRole('switch')).toBeChecked(); // the drop was no click
});

test('Search: with App Search off the apps are quiet, and the two Shell extensions still answer', async ({ page }) => {
  await open(page);
  await top(page).getByRole('switch', { name: 'App Search' }).click();
  await expect(provider(page, 'files').getByRole('switch')).toBeDisabled();
  await ask(page, 'terminal');
  await expect.poll(() => sections(page)).toEqual(['App Center', 'Firefox']);
});

test('Search Locations: all of Home is searched until it is off, and then only the folders added', async ({ page }) => {
  await open(page);
  await ask(page, 'readme.md');
  await expect(rows(page, 'Files')).toContainText(['README.md']);
  await leave(page);
  await top(page).getByRole('button', { name: /^Search Locations/ }).click();
  const places = top(page).locator('.adw-group', { hasText: 'Default Locations' }).getByRole('switch');
  const custom = top(page).locator('.adw-group', { hasText: 'Custom Locations' });
  await expect(places.and(page.locator('[aria-checked="true"]'))).toHaveCount(1);
  await places.first().click(); // Home
  await expect(custom.locator('.titles')).toHaveCount(0);
  await top(page).getByRole('button', { name: 'Add Location' }).click();
  const chooser = page.getByRole('dialog', { name: 'Select Location' });
  await chooser.getByRole('listbox', { name: 'Places' }).getByRole('option', { name: 'Home' }).click();
  await chooser.locator('[data-path="/home/ubuntu/Documents"]').click();
  await chooser.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(places.and(page.locator('[aria-checked="true"]'))).toHaveCount(1); // Documents has a place of its own
  await ask(page, 'documents');
  await expect.poll(() => sections(page)).toEqual(['Files', 'Firefox']); // Files has loaded, so its silence below counts
  await ask(page, 'readme.md');
  await expect.poll(() => sections(page)).toEqual(['Firefox']);
  await leave(page);
  await top(page).getByRole('button', { name: 'Add Location' }).click();
  await chooser.getByRole('listbox', { name: 'Places' }).getByRole('option', { name: 'Home' }).click();
  await chooser.locator('[data-path="/home/ubuntu/Desktop"]').click();
  await chooser.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(custom.locator('.titles')).toHaveText(['Desktop']);
  await ask(page, 'readme.md');
  await expect(rows(page, 'Files')).toContainText(['README.md']);
  await leave(page);
  await custom.getByRole('button', { name: 'Open Folder' }).click();
  const files = page.locator('.window[data-app="files"]');
  await expect(files).toBeVisible();
  await page.keyboard.press('Control+w'); // it covers the page
  await expect(files).toHaveCount(0);
  await custom.getByRole('button', { name: 'Remove Folder' }).click();
  await expect(custom.locator('.titles')).toHaveCount(0);
});

test('Overview: the system\'s own actions are found too, and the clear button empties the search', async ({ page }) => {
  await logIn(page, '');
  await ask(page, 'power');
  const tiles = page.locator('.grid-results .overview-tile');
  await expect(tiles).toHaveText(['Power Off']);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.locator('.search-results')).toHaveCount(0);
  await expect(page.locator('input.search-entry')).toBeFocused();
  await ask(page, 's');
  await expect(tiles).toHaveCount(6); // no more than six, apps first
  await ask(page, 'restart');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ov-back')).toHaveCount(0);
  await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toContainText('Restart');
});

test('Overview: App Center answers half a second later, and its result opens the app\'s page there', async ({ page }) => {
  await logIn(page, '');
  await ask(page, 'prometheus');
  await expect.poll(() => sections(page)).toEqual(['Files', 'App Center', 'Firefox']); // a file on the desktop names it too
  await expect(rows(page, 'App Center').locator('.title')).toHaveText(['thanos']);
  await rows(page, 'App Center').click();
  const store = page.locator('.window[data-app="app-center"]');
  await expect(store).toContainText('Highly available Prometheus');
  await ask(page, 'solana');
  await section(page, 'App Center').locator('.provider').click(); // the same search in the app, in the window that is open
  await expect(store).toHaveCount(1);
  await expect(store.getByRole('textbox')).toHaveValue('solana');
  await expect(store).toContainText('Opentrail');
});

test('Overview: an app\'s own button says how many more there are, and opens the same search in it', async ({ page }) => {
  await logIn(page);
  await ask(page, 'set');
  await expect(rows(page, 'Settings')).toHaveCount(5);
  await ask(page, 'sc');
  const button = section(page, 'Settings').locator('.provider');
  await expect(button).toHaveText(/Settings\s*\d+ more$/);
  await button.click();
  await expect(settings(page).getByRole('searchbox').or(settings(page).locator('.searchbar input'))).toHaveValue('sc');
  await ask(page, 'documents');
  await section(page, 'Files').locator('.provider').click();
  await expect(page.locator('.window[data-app="files"]')).toContainText('Documents');
  await expect(page.locator('.window[data-app="files"] input').first()).toHaveValue('documents');
});

test('Overview: the keys go from the search to the results, and Enter searches the web when nothing else is found', async ({ page, context }) => {
  await context.route('https://www.google.com/**', (r) => r.fulfill({ body: 'found' }));
  await logIn(page);
  await ask(page, 'set');
  await expect(page.locator('.search-results .first')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(rows(page, 'Settings').first()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(section(page, 'Settings').locator('.provider')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(rows(page, 'Settings').first()).toBeFocused();
  await page.keyboard.type('x'); // typing goes back to the search
  await expect(page.locator('input.search-entry')).toBeFocused();
  await page.locator('input.search-entry').fill('xyz abc');
  await expect.poll(() => sections(page)).toEqual(['Firefox']);
  await expect(rows(page, 'Firefox')).toHaveText(/Search online\s*Search "xyz abc" on the web/);
  await page.keyboard.press('Enter');
  await expect(page.locator('.window[data-app="firefox"]')).toBeVisible();
  await expect(page.locator('.window[data-app="firefox"]')).toContainText('google.com');
});
