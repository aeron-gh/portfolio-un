import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const RESUME = '/home/ubuntu/Desktop/Resume.pdf';
/** The first PDF waits for 1.7 MB of pdf.js and its worker to parse: seconds on a busy machine. */
const LOADED = { timeout: 15_000 };
const PDF = readFileSync('e2e/fixtures/sample.pdf'); // three A4 pages titled "Sample Document"

/** Resume.pdf on the desktop, as the seed adds it once public/resume.pdf exists. */
async function withResume(page: Page) {
  await page.route('**/test/sample.pdf', (r) => r.fulfill({ body: PDF, contentType: 'application/pdf' })); // the fixture's bytes
  await page.addInitScript((path) => {
    const node = { name: 'Resume.pdf', kind: 'file', mime: 'application/pdf', url: '/test/sample.pdf', size: 1382, mtime: '2026-01-01T00:00:00.000Z' };
    localStorage.setItem('ubuntu.fs.v1', JSON.stringify({ [path]: node }));
  }, RESUME);
}

async function session(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

const viewer = (page: Page) => page.locator('.window[data-app="document-viewer"]');
const pages = (page: Page) => viewer(page).locator('.page');
const entry = (page: Page) => viewer(page).getByLabel('Current Page');

async function openResume(page: Page) {
  await withResume(page);
  await session(page);
  await page.locator(`.desktop-icon[data-path="${RESUME}"]`).dblclick();
  await expect(page.getByRole('dialog', { name: 'Sample Document – Resume.pdf' })).toBeVisible(LOADED);
  await expect(pages(page)).toHaveCount(3);
}

/** How many dark pixels pdf.js drew on a page: the text is there once this is above 0. */
const ink = (page: Page, n: number) =>
  pages(page).nth(n).locator('canvas').evaluate((c: HTMLCanvasElement) => {
    if (!c.width) return 0;
    const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 128 && data[i + 3] > 0) dark++;
    return dark;
  });

test('F10 opens the menu, also from the page number', async ({ page }) => {
  await openResume(page);
  await entry(page).focus();
  await page.keyboard.press('F10');
  await expect(page.getByRole('menuitem').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem')).toHaveCount(0);
});

test('a PDF on the desktop opens in Document Viewer: its title over the file name, pages drawn, thumbnails beside', async ({ page }) => {
  await openResume(page);
  const win = viewer(page);
  await expect(win.locator('.window-title .title')).toHaveText('Sample Document');
  await expect(win.locator('.window-title .subtitle')).toHaveText('Resume.pdf');
  await expect(entry(page)).toHaveValue('1');
  await expect(win.locator('.of')).toHaveText('of 3');
  await expect.poll(() => ink(page, 0)).toBeGreaterThan(100);
  await expect(win.getByRole('listbox', { name: 'Thumbnails' }).getByRole('option')).toHaveCount(3);
  // automatic sizing: a portrait page as wide as the view less 12px each side
  const view = (await win.locator('.view').boundingBox())!;
  const first = (await pages(page).first().boundingBox())!;
  expect(Math.abs(first.width - (view.width - 24))).toBeLessThan(1);
  expect(first.y - view.y).toBeCloseTo(12, 0);
});

test('moving through the pages: n, the page entry and a thumbnail', async ({ page }) => {
  await openResume(page);
  const win = viewer(page);
  await win.locator('.view').focus();
  await page.keyboard.press('n');
  await expect(entry(page)).toHaveValue('2');
  await entry(page).fill('3');
  await page.keyboard.press('Enter');
  await expect(entry(page)).toHaveValue('3');
  const view = (await win.locator('.view').boundingBox())!;
  await expect.poll(async () => (await pages(page).nth(2).boundingBox())!.y - view.y).toBeLessThan(view.height / 2);
  await win.getByRole('option', { name: 'Page 1' }).click();
  await expect(entry(page)).toHaveValue('1');
  await expect.poll(async () => Math.round((await pages(page).first().boundingBox())!.y - view.y)).toBe(12);
});

test('zooming in makes the pages 1.2 times as big, and Fit Automatically brings the width back', async ({ page }) => {
  await openResume(page);
  const win = viewer(page);
  const fit = win.getByRole('button', { name: 'Fit Automatically' });
  await expect(fit).toHaveCount(0); // shown only away from automatic sizing
  const before = (await pages(page).first().boundingBox())!.width;
  await win.getByRole('button', { name: 'Zoom In' }).click();
  await expect.poll(async () => (await pages(page).first().boundingBox())!.width / before).toBeCloseTo(1.2, 2);
  await fit.click();
  await expect.poll(async () => (await pages(page).first().boundingBox())!.width).toBeCloseTo(before, 0);
  await expect(fit).toHaveCount(0);
});

test('Night Mode turns the pages dark; F9 hides and shows the sidebar', async ({ page }) => {
  await openResume(page);
  const win = viewer(page);
  await win.locator('.view').focus();
  await page.keyboard.press('Control+i');
  await expect(pages(page).first()).toHaveClass(/night/);
  await page.keyboard.press('F9');
  await expect(win.getByRole('listbox', { name: 'Thumbnails' })).toHaveCount(0);
  await win.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await expect(win.getByRole('listbox', { name: 'Thumbnails' })).toBeVisible();
  await win.getByRole('button', { name: 'Main Menu' }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: 'Night Mode' })).toHaveAttribute('aria-checked', 'true');
});

test('Dual sets pages side by side like a book; a right-click and Properties show what the real one does', async ({ page }) => {
  await openResume(page);
  const win = viewer(page);
  await win.locator('.view').focus();
  await page.keyboard.press('d');
  const box = async (n: number) => (await pages(page).nth(n).boundingBox())!;
  await expect.poll(async () => Math.round((await box(1)).y - (await box(2)).y)).toBe(0); // pages 2 and 3 share a row
  expect((await box(0)).x).toBeGreaterThan((await box(1)).x); // page 1 alone on the right
  const view = (await win.locator('.view').boundingBox())!;
  await page.mouse.click(view.x + view.width / 2, view.y + 100, { button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Copy' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Highlight (h)' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await win.locator('.view').focus();
  await page.keyboard.press('Alt+Enter');
  const dialog = win.getByRole('dialog', { name: 'Properties' });
  await expect(dialog.getByText(RESUME)).toBeVisible();
  await expect(dialog.getByText('A4, Portrait (8.26 × 11.69 inch)')).toBeVisible();
});

test('with no document: Open a Document, and Open… picks a PDF in Files', async ({ page }) => {
  await withResume(page);
  await session(page);
  await page.evaluate(() => (window as unknown as { ubuntu: { launch: (a: string) => unknown } }).ubuntu.launch('document-viewer'));
  const win = page.getByRole('dialog', { name: 'Document Viewer' });
  await expect(win.getByRole('heading', { name: 'Open a Document' })).toBeVisible();
  await win.getByRole('button', { name: 'Open…' }).click();
  const chooser = page.getByRole('dialog', { name: 'Pick Files' });
  await chooser.getByRole('listbox', { name: 'Places' }).getByRole('option', { name: 'Home' }).click();
  await chooser.getByRole('option', { name: 'Desktop', exact: true }).dblclick();
  await chooser.getByRole('option', { name: 'Resume.pdf', exact: true }).dblclick();
  await expect(page.getByRole('dialog', { name: 'Sample Document – Resume.pdf' })).toBeVisible(LOADED);
  await expect(pages(page)).toHaveCount(3);
});

test('a file that is not a PDF says it cannot be opened', async ({ page }) => {
  await page.route('**/test/sample.pdf', (r) => r.fulfill({ body: 'not a pdf', contentType: 'application/pdf' }));
  await page.addInitScript((path) => {
    const node = { name: 'Resume.pdf', kind: 'file', mime: 'application/pdf', url: '/test/sample.pdf', size: 9, mtime: '2026-01-01T00:00:00.000Z' };
    localStorage.setItem('ubuntu.fs.v1', JSON.stringify({ [path]: node }));
  }, RESUME);
  await session(page);
  await page.locator(`.desktop-icon[data-path="${RESUME}"]`).dblclick();
  await expect(viewer(page).getByRole('heading', { name: 'Unable to Open Document' })).toBeVisible(LOADED);
  await expect(viewer(page).getByRole('button', { name: 'Open Other File…' })).toBeVisible();
});
