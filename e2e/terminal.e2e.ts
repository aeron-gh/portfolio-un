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
  await expect.poll(() => lines(page)).toContain('Desktop/  Documents/  Downloads/');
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

test('Ctrl+Alt+T opens a terminal; it is dark until Light Style is picked from the menu', async ({ page }) => {
  await session(page);
  await page.keyboard.press('Control+Alt+KeyT');
  await expect(term(page)).toHaveAttribute('data-style', 'dark');
  await term(page).getByRole('button', { name: 'Main Menu' }).click();
  const menu = page.getByRole('menu', { name: 'Menu' });
  await expect(menu.getByText('New Window')).toBeVisible();
  await menu.getByRole('button', { name: 'Light Style' }).click();
  await expect(term(page)).toHaveAttribute('data-style', 'light');
  await menu.getByRole('button', { name: 'Zoom In' }).click();
  await expect(menu.getByTitle('Reset Zoom')).toHaveText('110%'); // the label names it, the tooltip says what it does
});

test('Open in Terminal from the desktop starts in ~/Desktop', async ({ page }) => {
  await session(page);
  await page.mouse.click(500, 400, { button: 'right' });
  await page.getByRole('menu', { name: 'Desktop menu' }).getByText('Open in Terminal').click();
  await expect(term(page).locator('.subtitle')).toHaveText('~/Desktop');
});
