import { expect, test, type Locator, type Page } from '@playwright/test';

const HOME = '/home/ubuntu';
const DOCS = `${HOME}/Documents`;
const TEXT_FILTERS = [
  { name: 'All Files', mime: null },
  { name: 'Text Files', mime: 'text/plain' },
];
const LINE_ENDING = {
  id: 'line-ending',
  label: 'Line Ending',
  selected: 'as-is',
  options: [
    { id: 'as-is', label: 'Unchanged' },
    { id: 'unix', label: 'Unix/Linux' },
    { id: 'windows', label: 'Windows' },
  ],
};

// What the page has with ?test-apps, and where these tests leave the chooser's answer.
type Hooks = { ubuntu: { launch: (app: string) => Promise<string>; choose: (parent: string, request: unknown) => Promise<unknown> }; answer?: unknown };

async function session(page: Page, width = 1280, height = 800) {
  await page.setViewportSize({ width, height });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

/** Opens a test window and a chooser over it, and leaves the answer in window.answer. */
async function choose(page: Page, request: Record<string, unknown>, size?: { width: number; height: number }) {
  await session(page, size?.width, size?.height);
  return page.evaluate(async (r) => {
    const h = window as unknown as Hooks; // this runs in the page, where only its own globals exist
    const parent = await h.ubuntu.launch('test-window');
    h.answer = 'pending';
    void h.ubuntu.choose(parent, r).then((a) => (h.answer = a));
    return parent;
  }, request);
}
const answer = (page: Page) => page.evaluate(() => (window as unknown as Hooks).answer);
const chooser = (page: Page, title: string) => page.getByRole('dialog', { name: title });
const item = (page: Page, title: string, name: string) => chooser(page, title).getByRole('listbox', { name: 'Content' }).getByRole('option', { name, exact: true });

test("an app's Open chooser is Files attached to its window, without the window's own parts", async ({ page }) => {
  const parent = await choose(page, { mode: 'open-files', filters: TEXT_FILTERS, filter: 1, folder: DOCS });
  const win = chooser(page, 'Pick Files');
  await expect(win).toBeVisible();
  await expect(win).toHaveClass(/attached/);
  expect(await win.getAttribute('data-app')).toBe(await page.locator(`.window[data-win="${parent}"]`).getAttribute('data-app'));
  const box = (await win.boundingBox())!;
  expect([box.width, box.height]).toEqual([890, 550]); // initial-size-file-chooser
  // nautilus_sidebar_set_show_trash: no Trash row, the window's title, and no main menu.
  await expect(win.getByRole('listbox', { name: 'Places' }).getByRole('option', { name: 'Trash', exact: true })).toHaveCount(0);
  await expect(win.locator('.sidebar .headerbar')).toContainText('Pick Files');
  await expect(win.getByRole('button', { name: 'Main Menu' })).toHaveCount(0);
  await expect(win.getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(win.getByRole('button', { name: 'New Folder' })).toHaveCount(0); // not when opening files
  await expect(win.getByRole('button', { name: 'Show Options' })).toBeVisible(); // Open Read-Only, below
  await expect(win.getByRole('textbox', { name: 'File Name' })).toHaveCount(0);
  await expect(win.getByTitle('Visible Files Filter')).toHaveText('Text Files');

  const open = win.getByRole('button', { name: 'Open', exact: true });
  await expect(open).toBeDisabled(); // open-files takes no folder, and nothing is picked
  expect((await open.boundingBox())!.height).toBe(44); // .pill: 24px of content, 10px above and below
  expect((await win.locator('.bar').boundingBox())!.height).toBe(68); // with the button's 6px and the toolbar's
  await item(page, 'Pick Files', 'about.md').click();
  await item(page, 'Pick Files', 'skills.md').click({ modifiers: ['Control'] });
  await expect(open).toBeEnabled();
  await open.click();
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/about.md`, `${DOCS}/skills.md`], choices: {} });
  await expect(win).toHaveCount(0);
});

test('activating: a folder opens in the chooser, a file is chosen', async ({ page }) => {
  await choose(page, { mode: 'open-file' });
  const win = chooser(page, 'Pick a File');
  await item(page, 'Pick a File', 'Documents').dblclick();
  await expect(win.getByRole('navigation', { name: 'Location' }).getByRole('button')).toHaveText(['Home', 'Documents']);
  await expect(answer(page)).resolves.toBe('pending');
  await item(page, 'Pick a File', 'contact.md').dblclick();
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/contact.md`], choices: {} });
  await expect(win).toHaveCount(0);
});

test('a chooser picking one file keeps one: no Ctrl+click extras, no band, no Select All', async ({ page }) => {
  await choose(page, { mode: 'open-file', folder: DOCS });
  const about = item(page, 'Pick a File', 'about.md');
  const skills = item(page, 'Pick a File', 'skills.md');
  await about.click();
  await skills.click({ modifiers: ['Control'] });
  await expect(about).toHaveAttribute('aria-selected', 'false');
  await expect(skills).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Control+a');
  await expect(chooser(page, 'Pick a File').getByRole('listbox', { name: 'Content' }).getByRole('option', { selected: true })).toHaveCount(1);
});

test('the filter hides other files but never folders', async ({ page }) => {
  await choose(page, { mode: 'open-file', filters: TEXT_FILTERS, filter: 1, folder: `${HOME}/Pictures` });
  const win = chooser(page, 'Pick a File');
  await expect(item(page, 'Pick a File', 'Wallpapers')).toBeVisible();
  await expect(item(page, 'Pick a File', 'abhishek.avif')).toHaveCount(0);
  await win.getByTitle('Visible Files Filter').click();
  const list = page.getByRole('listbox', { name: 'Visible Files Filter' });
  await expect(list.getByRole('option')).toHaveText(['All Files', 'Text Files']);
  await expect(list.getByRole('option', { name: 'Text Files' })).toHaveAttribute('aria-selected', 'true');
  await list.getByRole('option', { name: 'All Files' }).click();
  await expect(list).toHaveCount(0);
  await expect(item(page, 'Pick a File', 'abhishek.avif')).toBeVisible();
  await expect(win.getByTitle('Visible Files Filter')).toHaveText('All Files');
});

test('Esc closes the chooser, and the app hears nothing was chosen', async ({ page }) => {
  await choose(page, { mode: 'open-file', folder: DOCS });
  await expect(item(page, 'Pick a File', 'about.md')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chooser(page, 'Pick a File')).toHaveCount(0);
  await expect.poll(() => answer(page)).toBeNull();
});

test('the window-level shortcuts are not there: no tabs, no undo, no Properties', async ({ page }) => {
  await choose(page, { mode: 'open-file', folder: DOCS });
  const win = chooser(page, 'Pick a File');
  await item(page, 'Pick a File', 'about.md').click();
  for (const key of ['Control+t', 'Control+i', 'Alt+Enter', 'Control+n']) await page.keyboard.press(key);
  await expect(win.getByRole('tablist')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: /Properties/ })).toHaveCount(0);
  await expect(page.locator('.window[data-app="files"]')).toHaveCount(0); // Ctrl+N made no Files window
  // An item's middle-click opens no tab in a chooser.
  await item(page, 'Pick a File', 'about.md').click({ button: 'middle' });
  await expect(win.getByRole('tablist')).toHaveCount(0);
  await expect(win).toBeVisible();
});

test('saving: the name starts in its entry, selected up to the extension, and Save answers the path', async ({ page }) => {
  await choose(page, { mode: 'save-file', folder: DOCS, name: 'notes.txt' });
  const win = chooser(page, 'Save a File');
  const entry = win.getByRole('textbox', { name: 'File Name' });
  await expect(entry).toBeFocused();
  expect(await entry.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, 5]);
  await expect(win.getByRole('button', { name: 'New Folder' })).toBeVisible(); // a save can make folders
  await page.keyboard.type('plan');
  await expect(entry).toHaveValue('plan.txt');
  await expect(win.locator('[title="Reset File Name"]')).toBeAttached(); // under the entry until it closes
  await page.keyboard.press('Enter'); // activates-default
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/plan.txt`], choices: {} });
});

test('saving over a file: the button says Replace, the entry warns, and Replace asks first', async ({ page }) => {
  await choose(page, { mode: 'save-file', folder: DOCS, name: 'about.md' });
  const win = chooser(page, 'Save a File');
  const entry = win.getByRole('textbox', { name: 'File Name' });
  const accept = win.getByRole('button', { name: 'Replace', exact: true });
  await expect(accept).toHaveClass(/destructive/);
  await expect(entry).toHaveClass(/warning/); // FILE_NAME_DUPLICATED_LABEL_TIMEOUT, 500ms on
  await accept.click();
  const ask = page.getByRole('alertdialog', { name: 'Replace When Saving?' });
  await expect(ask).toContainText('“about.md” already exists in “Documents”. Saving will replace or overwrite its contents.');
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(entry).toBeFocused(); // to type another name
  await expect(answer(page)).resolves.toBe('pending');
  await accept.click();
  await page.getByRole('alertdialog', { name: 'Replace When Saving?' }).getByRole('button', { name: 'Replace' }).click();
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/about.md`], choices: {} });
});

test('saving: picking a file takes its name, and Reset File Name brings the suggestion back', async ({ page }) => {
  await choose(page, { mode: 'save-file', folder: DOCS, name: 'draft.txt' });
  const win = chooser(page, 'Save a File');
  const entry = win.locator('input[aria-label="File Name"]'); // also while it is hidden
  await item(page, 'Save a File', 'skills.md').click();
  await expect(entry).toHaveValue('skills.md');
  await expect(entry).toBeHidden(); // the entry went back to its button when the view took the focus
  await expect(win.getByTitle('Edit File Name')).toHaveAccessibleName('skills.md'); // labelled-by filename_label
  await win.getByRole('button', { name: 'Reset File Name' }).click();
  await expect(entry).toHaveValue('draft.txt');
  await expect(win.getByRole('listbox', { name: 'Content' }).getByRole('option', { selected: true })).toHaveCount(0);
  await expect(win.getByRole('button', { name: 'Reset File Name' })).toHaveCount(0);
});

test('a chooser that opens offers Open Read-Only before the app\'s choices, and the app is not told', async ({ page }) => {
  await choose(page, { mode: 'open-files', folder: DOCS, choices: [LINE_ENDING] });
  const win = chooser(page, 'Pick Files');
  const options = win.getByRole('button', { name: 'Show Options' });
  await options.click();
  // nautilus-portal.c: an OpenFile request gets x-nautilus-is-read-only, prepended to the choices menu.
  expect((await page.locator('.popover .modelbutton .label').allTextContents()).map((t) => t.trim())).toEqual(['Open Read-Only', 'Line Ending']);
  const readOnly = page.getByRole('menuitemcheckbox', { name: 'Open Read-Only' });
  await expect(readOnly).toHaveAttribute('aria-checked', 'false');
  await readOnly.click();
  await expect(readOnly).toHaveCount(0); // a click closes the menu
  await options.click();
  await expect(readOnly).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await item(page, 'Pick Files', 'about.md').dblclick();
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/about.md`], choices: { 'line-ending': 'as-is' } }); // GTK drops "writable"
});

test("the app's choices are submenus of radio items, and the answer carries them", async ({ page }) => {
  await choose(page, { mode: 'save-file', folder: DOCS, name: 'notes.txt', choices: [LINE_ENDING] });
  const win = chooser(page, 'Save a File');
  await win.getByRole('button', { name: 'Show Options' }).click();
  await expect(page.getByRole('menuitemcheckbox')).toHaveCount(0); // SaveFile: no Open Read-Only
  await page.getByRole('menuitem', { name: 'Line Ending' }).click();
  await expect(page.getByRole('menuitemradio')).toHaveText(['Unchanged', 'Unix/Linux', 'Windows']);
  await expect(page.getByRole('menuitemradio', { name: 'Unchanged' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('menuitemradio', { name: 'Windows' }).click();
  await win.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => answer(page)).toEqual({ paths: [`${DOCS}/notes.txt`], choices: { 'line-ending': 'windows' } });
});

test('682px or narrower: the name has a row of its own, and the tools come down beside the button', async ({ page }) => {
  await choose(page, { mode: 'save-file', folder: DOCS, name: 'notes.txt', filters: TEXT_FILTERS }, { width: 640, height: 720 });
  const win = chooser(page, 'Save a File');
  const header = win.locator('.content .headerbar');
  await expect(header.getByRole('button', { name: 'Back' })).toBeVisible(); // show-history-controls: true
  await expect(header.getByRole('button', { name: 'New Folder' })).toHaveCount(0);
  await expect(header.getByRole('button', { name: 'Show Sidebar' })).toHaveCount(0);
  const bar = win.locator('.bar.narrow');
  await expect(bar.getByRole('button', { name: 'Show Sidebar' })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'New Folder' })).toBeVisible();
  await expect(bar.getByTitle('Visible Files Filter')).toHaveText(''); // the funnel alone
  const name = (await bar.getByRole('textbox', { name: 'File Name' }).boundingBox())!;
  const save = (await bar.getByRole('button', { name: 'Save', exact: true }).boundingBox())!;
  expect(name.y + name.height).toBeLessThanOrEqual(save.y);
  await page.keyboard.press('Escape'); // from the entry too: the chooser's own Esc
  await expect(win).toHaveCount(0);
});

test('the sidebar title is cut at its end, and only a cut title has a tooltip', async ({ page }) => {
  const title = 'Choose the Folder Where Every Exported Picture Should Go';
  await choose(page, { mode: 'open-folder', title });
  const label = chooser(page, title).locator('.sidebar .headerbar .title');
  await expect(label).toHaveText(title);
  await label.hover(); // title_widget_query_tooltip: the label, when it is ellipsized
  await expect(label).toHaveAttribute('title', title);
  expect(await label.evaluate((el) => getComputedStyle(el).textOverflow)).toBe('ellipsis');
});

test('a title that fits has no tooltip', async ({ page }) => {
  await choose(page, { mode: 'open-folder' });
  const label = chooser(page, 'Select a Folder').locator('.sidebar .headerbar .title');
  await label.hover();
  await expect(label).not.toHaveAttribute('title');
});

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
}

test("a chooser's path bar has no menu, takes no drop and opens no tab (browse mode only)", async ({ page }) => {
  await choose(page, { mode: 'open-file', folder: DOCS });
  const win = chooser(page, 'Pick a File');
  const home = win.getByRole('navigation', { name: 'Location' }).getByRole('button', { name: 'Home' });
  await home.click({ button: 'right' }); // pop_up_pathbar_context_menu
  await expect(page.getByRole('menu')).toHaveCount(0);
  await home.click({ button: 'middle' });
  await expect(page.locator('.window')).toHaveCount(2); // the app's window and its chooser, nothing more
  await expect(win.getByRole('tablist')).toHaveCount(0);
  await drag(page, item(page, 'Pick a File', 'about.md'), home); // gtk_drop_target_reject
  await expect(item(page, 'Pick a File', 'about.md')).toBeVisible();
});
