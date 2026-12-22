import { expect, test, type Page } from '@playwright/test';

async function session(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

const term = (page: Page) => page.locator('.window[data-app="terminal"]');
const lines = (page: Page) => term(page).locator('.term .line').allTextContents();
async function run(page: Page, line: string) {
  await page.keyboard.type(line);
  await page.keyboard.press('Enter');
}

async function open(page: Page) {
  await session(page);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await page.locator('.overview-tile[data-tile="terminal"]').click();
  await expect(term(page).locator('.term .line').last()).toHaveText('ubuntu@aeron:~$  '); // the prompt, then the cursor's cell
  await expect(term(page).locator('.probe')).toHaveCSS('width', '800px'); // 100 letters in the real font, which can come after the prompt
}

test('it opens at 80 × 24 with only the prompt, and the title follows the folder', async ({ page }) => {
  await open(page);
  await expect(term(page).locator('.title')).toHaveText('ubuntu@aeron: ~');
  await expect(term(page).locator('.subtitle')).toHaveText('~');
  // 80 cells of 8px and 24 of 18px, the padding, and the 46px header
  await expect.poll(async () => (await term(page).boundingBox())?.width).toBe(652);
  expect((await term(page).boundingBox())?.height).toBe(489);
  await run(page, 'cd Documents');
  await expect(term(page).locator('.subtitle')).toHaveText('~/Documents');
  await run(page, 'ls');
  await expect.poll(() => lines(page)).toContain('about.md  contact.md  skills.md');
});

test('commands change the same files the desktop shows, and errors read as on Ubuntu', async ({ page }) => {
  await open(page);
  await run(page, 'echo hello > Desktop/note.txt');
  await expect(page.locator('.desktop-icon[data-path="/home/ubuntu/Desktop/note.txt"]')).toBeVisible();
  await run(page, 'cat Desktop/note.txt nope');
  await run(page, 'neofetch');
  await expect.poll(() => lines(page)).toEqual(expect.arrayContaining(['hello', 'cat: nope: No such file or directory', 'neofetch: command not found']));
  await run(page, 'xdg-open Desktop/note.txt');
  await expect(page.locator('.window[data-app="text-editor"]')).toBeVisible();
});

test('Tab completes a folder, and a second Tab lists the choices', async ({ page }) => {
  await open(page);
  await page.keyboard.type('cd Doc');
  await page.keyboard.press('Tab');
  await expect(term(page).locator('.term .line').last()).toHaveText('ubuntu@aeron:~$ cd Documents/ ');
  await page.keyboard.press('Control+U');
  await page.keyboard.type('ls D');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect.poll(() => lines(page)).toContain('Desktop/   Documents/ Downloads/ '); // readline: one width for every column
});

test('Shift+Ctrl+T adds a tab with the tab bar; exit closes the tab, then the window', async ({ page }) => {
  await open(page);
  await run(page, 'cd /tmp');
  await page.keyboard.press('Control+Shift+T');
  await expect(term(page).getByRole('tab')).toHaveCount(2);
  await expect(term(page).locator('.subtitle')).toHaveText('/tmp'); // a new tab starts where the last one was
  await run(page, 'exit');
  await expect(term(page).getByRole('tab')).toHaveCount(0);
  await run(page, 'exit');
  await expect(term(page)).toHaveCount(0);
});

test('Ctrl+Alt+T opens a terminal; it is dark until Light style is picked from the menu', async ({ page }) => {
  await session(page);
  await page.keyboard.press('Control+Alt+KeyT');
  await expect(term(page)).toHaveAttribute('data-style', 'dark');
  await term(page).getByRole('button', { name: 'Main Menu' }).click();
  const menu = page.getByRole('menu', { name: 'Menu' });
  await expect(menu.getByText('New Window')).toBeVisible();
  await menu.getByRole('radio', { name: 'Light style' }).click();
  await expect(term(page)).toHaveAttribute('data-style', 'light');
  await menu.getByRole('button', { name: 'Zoom in' }).click();
  await expect(menu.getByTitle('Reset Zoom')).toHaveText('110%'); // the label names it, the tooltip says what it does
});

test('Open in Terminal from the desktop starts in ~/Desktop', async ({ page }) => {
  await session(page);
  await page.mouse.click(500, 400, { button: 'right' });
  await page.getByRole('menu', { name: 'Desktop menu' }).getByText('Open in Terminal').click();
  await expect(term(page).locator('.subtitle')).toHaveText('~/Desktop');
});

test('a drag selects cells as VTE does, Copy takes them, and Paste waits for something copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await run(page, 'ls');
  const box = (await term(page).locator('.term').boundingBox())!;
  const at = (col: number, row: number): [number, number] => [box.x + 6 + col * 8 + 4, box.y + 7 + row * 18 + 9];
  await page.mouse.move(box.x + 8, box.y + 14); // the rig's press: in the left half of the first cell
  await page.mouse.down();
  await page.mouse.move(...at(30, 1)); // the middle of the r in Open-Source: past the middle takes the cell
  await page.mouse.up();
  await expect(term(page).locator('.tail')).toHaveCount(1); // the first row is lit to its right edge
  await page.mouse.click(...at(40, 10), { button: 'right' });
  const menu = page.getByRole('menu', { name: 'Menu' });
  await expect(menu.getByRole('menuitem', { name: 'Paste' })).toBeDisabled();
  await menu.getByRole('menuitem', { name: 'Copy' }).first().click(); // before Copy as HTML
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('ubuntu@aeron:~$ ls\nDesktop    Downloads  Open-Sour');
  await page.mouse.click(...at(40, 10), { button: 'right' });
  await expect(menu.getByRole('menuitem', { name: 'Paste' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.mouse.dblclick(...at(24, 1));
  await expect(term(page).locator('.sel')).toHaveText(['Open-Source']); // a hyphen is a word character in VTE
  await page.mouse.click(...at(40, 10));
  await expect(term(page).locator('.sel')).toHaveCount(0);
});

test('a second tab grows the window by the tab bar, and zoom keeps the grid and the top-left corner', async ({ page }) => {
  await open(page);
  const size = () => term(page).boundingBox() as Promise<{ x: number; y: number; width: number; height: number }>;
  const before = await size();
  const rows = () => term(page).locator('.term').evaluate((t) => t.clientHeight);
  const tall = await rows();
  await page.keyboard.press('Control+Shift+T');
  await expect.poll(async () => (await size()).height).toBe(before.height + 40);
  expect(await rows()).toBe(tall);
  await page.keyboard.press('Control+Shift+W');
  await expect.poll(async () => (await size()).height).toBe(before.height);
  await page.keyboard.press('Control+=');
  await page.keyboard.press('Control+=');
  const cell = await term(page).locator('.probe').evaluate((p: HTMLElement) => [p.offsetWidth / 100, p.offsetHeight / 10]);
  await expect.poll(async () => (await size()).width).toBe(80 * cell[0] + 12);
  const after = await size();
  expect([after.x, after.y, after.height]).toEqual([before.x, before.y, 46 + 24 * cell[1] + 11]);
});

test('zoom keys pressed faster than the screen redraws keep the grid too', async ({ page }) => {
  await open(page);
  const { width, height } = (await term(page).boundingBox())!;
  const press = (key: string) =>
    page.evaluate(async (key) => {
      for (let i = 0; i < 3; i++) {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }));
        for (let k = 0; k < 50; k++) await null; // the app finishes its work, but no frame is drawn
      }
    }, key);
  await press('=');
  const cell = await term(page).locator('.probe').evaluate((p: HTMLElement) => p.offsetWidth / 100);
  await expect.poll(async () => (await term(page).boundingBox())?.width).toBe(80 * cell + 12);
  await press('-');
  await expect.poll(async () => (await term(page).boundingBox())?.width).toBe(width);
  expect((await term(page).boundingBox())?.height).toBe(height);
});

test('a click on the desktop leaves the window unfocused: the desktop icons are a window of their own', async ({ page }) => {
  await open(page);
  await expect(term(page)).not.toHaveClass(/backdrop/);
  await page.mouse.click(200, 700);
  await expect(term(page)).toHaveClass(/backdrop/);
  await term(page).locator('.term').click();
  await expect(term(page)).not.toHaveClass(/backdrop/);
});

test('the window has its final size and place before the font arrives', async ({ page }) => {
  await session(page);
  let send = () => {};
  const held = new Promise<void>((done) => (send = done));
  await page.route(/\.woff2/, async (route) => (await held, route.continue())); // Terminal's font loads with its window
  await page.keyboard.press('Control+Alt+t');
  await expect(term(page).locator('.term .line').last()).toHaveText('ubuntu@aeron:~$  ');
  const early = await term(page).boundingBox();
  await expect(term(page).locator('.probe')).not.toHaveCSS('width', '800px');
  send();
  await expect(term(page).locator('.probe')).toHaveCSS('width', '800px');
  expect(await term(page).boundingBox()).toEqual(early);
});
