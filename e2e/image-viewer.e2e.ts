import { expect, test, type Page } from '@playwright/test';

const DESK = '/home/ubuntu/Desktop';
const IMAGES: Record<string, [number, number, string]> = { 'photo.svg': [800, 600, '#e95420'], 'shot2.svg': [400, 300, '#0e8420'], 'shot10.svg': [1600, 1200, '#0066cc'] };
const svg = ([w, h, fill]: [number, number, string]) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${fill}"/></svg>`;

/** Three pictures on the desktop, and with `broken` a .png that holds no picture. */
async function session(page: Page, broken = false) {
  await page.route('**/test/img/*', (r) => r.fulfill({ body: svg(IMAGES[r.request().url().split('/').pop()!]), contentType: 'image/svg+xml' }));
  await page.addInitScript(({ desk, names, broken }) => {
    const at = (name: string, extra: object) => [`${desk}/${name}`, { name, kind: 'file', size: 2048, mtime: '2026-01-01T00:00:00.000Z', ...extra }];
    const nodes = names.map((name) => at(name, { mime: 'image/svg+xml', url: `/test/img/${name}` }));
    if (broken) nodes.push(at('broken.png', { mime: 'image/png' })); // Loupe lists it too: its name says png
    localStorage.setItem('ubuntu.fs.v1', JSON.stringify(Object.fromEntries(nodes)));
  }, { desk: DESK, names: Object.keys(IMAGES), broken });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
}

const viewer = (page: Page) => page.locator('.window[data-app="image-viewer"]');
const img = (page: Page) => viewer(page).locator('.page img').last();
const width = (page: Page) => img(page).evaluate((e) => e.style.width);

async function open(page: Page, name: string, broken = false) {
  await session(page, broken);
  await page.locator(`.desktop-icon[data-path="${DESK}/${name}"]`).dblclick();
  await expect(page.getByRole('dialog', { name })).toBeVisible();
}

test('a picture opens at best fit, and the window takes its size', async ({ page }) => {
  await open(page, 'photo.svg');
  // 800x600 fits a 1280x800 screen at 100 %: the window is the picture plus the 46px header
  await expect.poll(async () => (await viewer(page).boundingBox())?.width).toBe(800);
  expect((await viewer(page).boundingBox())?.height).toBe(646);
  await expect.poll(() => width(page)).toBe('800px');
  await expect(viewer(page).getByRole('button', { name: 'Edit Image' })).toBeDisabled();
});

test('the folder is browsed in name order, numbers in order, with no wrap-around', async ({ page }) => {
  await open(page, 'photo.svg');
  const v = viewer(page);
  await expect(v.getByRole('button', { name: 'Previous Image' })).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog', { name: 'shot2.svg' })).toBeVisible();
  await v.getByRole('button', { name: 'Next Image' }).click();
  await expect(page.getByRole('dialog', { name: 'shot10.svg' })).toBeVisible();
  await expect(v.getByRole('button', { name: 'Next Image' })).toBeDisabled();
  await page.keyboard.press('Home');
  await expect(page.getByRole('dialog', { name: 'photo.svg' })).toBeVisible();
});

test('zoom: keys, the toggle, the level menu and a typed level', async ({ page }) => {
  await open(page, 'photo.svg');
  const v = viewer(page);
  await expect.poll(() => width(page)).toBe('800px');
  await expect(v.getByRole('button', { name: 'Zoom Out' })).toHaveCount(0); // at best fit
  await page.keyboard.press('+');
  await expect.poll(() => width(page)).toBe('1200px');
  await expect(v.getByRole('button', { name: 'Zoom Out' })).toBeVisible();
  await page.keyboard.press('0');
  await expect.poll(() => width(page)).toBe('800px');
  await v.getByRole('button', { name: 'Zoom to Specific Level' }).click();
  await page.getByRole('menuitem', { name: '200 %' }).click();
  await expect.poll(() => width(page)).toBe('1600px');
  await v.getByRole('button', { name: 'Zoom to Specific Level' }).click();
  await page.getByLabel('Custom Zoom Level').fill('50');
  await page.getByLabel('Custom Zoom Level').press('Enter');
  await expect.poll(() => width(page)).toBe('400px');
  await v.getByRole('button', { name: 'Toggle Zoom' }).click();
  await expect.poll(() => width(page)).toBe('800px');
});

test('rotation turns the picture and fits it again; the right-click menu rotates too', async ({ page }) => {
  await open(page, 'photo.svg');
  await expect.poll(() => width(page)).toBe('800px');
  await page.keyboard.press('Control+r');
  await expect.poll(() => img(page).evaluate((e) => e.style.rotate)).toBe('90deg');
  await expect.poll(() => width(page)).toBe('600px'); // 600x800 standing in an 800x600 view: 75 %
  await img(page).click({ button: 'right' });
  await page.getByRole('button', { name: 'Rotate Left' }).click();
  await expect.poll(() => img(page).evaluate((e) => e.style.rotate)).toBe('0deg');
});

test('Properties lists the folder, size, format and file size', async ({ page }) => {
  await open(page, 'photo.svg');
  await page.keyboard.press('F9');
  const props = viewer(page).getByRole('complementary', { name: 'Image Properties' });
  await expect(props).toContainText('Desktop');
  await expect(props).toContainText('800 × 600');
  await expect(props).toContainText('SVG');
  await expect(props).toContainText('2.0 kB');
  await expect(props).toContainText('File Modified');
});

test('Delete moves to the trash and shows the next picture; Undo brings it back; the last one leaves the start page', async ({ page }) => {
  await open(page, 'shot2.svg');
  await page.keyboard.press('Delete');
  await expect(page.getByRole('dialog', { name: 'shot10.svg' })).toBeVisible();
  await expect(viewer(page).getByRole('status')).toContainText('Image moved to trash');
  await viewer(page).getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('dialog', { name: 'shot2.svg' })).toBeVisible();
  for (const name of ['shot10.svg', 'photo.svg']) {
    await page.keyboard.press('Delete');
    await expect(page.getByRole('dialog', { name })).toBeVisible();
  }
  await page.keyboard.press('Delete');
  await expect(page.getByRole('dialog', { name: 'Image Viewer' })).toBeVisible();
  await expect(viewer(page).getByText('View and Edit Images')).toBeVisible();
});

test('a file that is not a picture shows the error page', async ({ page }) => {
  await open(page, 'broken.png', true);
  await expect(viewer(page).getByText('Could not Load Image')).toBeVisible();
  await expect(viewer(page).getByRole('button', { name: 'Reload' })).toBeVisible();
});

test('from the Utilities folder it opens on the start page, and Open Files asks for an image', async ({ page }) => {
  await session(page);
  await page.getByRole('button', { name: 'Show Apps' }).click();
  await page.locator('.overview-tile[data-tile="Utilities"]').click();
  await page.getByRole('dialog', { name: 'Utilities' }).getByRole('button', { name: 'Image Viewer' }).click();
  await expect(viewer(page).getByText('View and Edit Images')).toBeVisible();
  await expect(viewer(page).getByRole('button', { name: 'Toggle Fullscreen' })).toBeDisabled();
  await viewer(page).getByRole('button', { name: 'Open Files…' }).click();
  await expect(page.getByRole('dialog', { name: 'Open Image' })).toBeVisible();
});

test('with a picture open the menu items are enabled', async ({ page }) => {
  await open(page, 'photo.svg');
  await page.keyboard.press('F10');
  for (const name of ['Open With…', 'Print…', 'Set as Background…', 'Help', 'Keyboard Shortcuts']) await expect(page.getByRole('menuitem', { name })).toBeEnabled();
});

test('Ctrl+F8 shows the picture as a background first: Cancel keeps the old one, Set keeps a copy and says so', async ({ page }) => {
  await open(page, 'photo.svg');
  const wall = page.locator('.wall.real');
  const asked = page.getByRole('dialog', { name: 'Set Background' });
  await page.keyboard.press('Control+F8');
  await expect(asked.locator('.preview')).toHaveAttribute('style', /photo\.svg/);
  const box = (await asked.boundingBox())!;
  expect([box.width, box.height]).toEqual([500, 302]);
  await asked.getByRole('button', { name: 'Cancel' }).click();
  await expect(asked).toHaveCount(0);
  await expect(wall).not.toHaveAttribute('style', /photo\.svg/);
  await expect(viewer(page).getByRole('status')).toHaveCount(0);

  await page.keyboard.press('Control+F8');
  await asked.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(asked).toHaveCount(0);
  await expect(wall).toHaveAttribute('style', /photo\.svg/);
  await expect(viewer(page).getByRole('status')).toContainText('Set as background.');

  // the next picture takes the place of the copy
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog', { name: 'shot2.svg' })).toBeVisible();
  await page.keyboard.press('Control+F8');
  await asked.getByRole('button', { name: 'Set', exact: true }).click();
  await expect(wall).toHaveAttribute('style', /shot2\.svg/);
  const kept = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ubuntu.fs.v1')!)).filter((p) => p.startsWith('/home/ubuntu/.config/')));
  expect(kept).toEqual(['/home/ubuntu/.config/background']);
});

test('the delete question is up to 372px wide, and its heading is smaller where it does not fit', async ({ page }) => {
  await session(page);
  await page.route('**/test/img/shot2.svg', (r) => r.fulfill({ body: svg([200, 300, '#0e8420']), contentType: 'image/svg+xml' }));
  const question = page.getByRole('alertdialog');
  const heading = question.getByRole('heading', { name: 'Permanently Delete Image?' });
  // adw-alert-dialog.c measure_child and allocate_heading: .title-2 is 800, .title-4 is 700
  for (const [name, inWindow, wide, weight] of [['photo.svg', 800, 372, '800'], ['shot2.svg', 360, 300, '700']] as const) {
    await page.locator(`.desktop-icon[data-path="${DESK}/${name}"]`).dblclick();
    await expect.poll(async () => (await viewer(page).last().boundingBox())?.width).toBe(inWindow);
    await page.keyboard.press('Shift+Delete');
    await expect(heading).toHaveCSS('font-weight', weight);
    expect((await question.boundingBox())!.width).toBe(wide);
    await page.keyboard.press('Escape');
    await expect(question).toHaveCount(0);
    await viewer(page).getByRole('button', { name: 'Close' }).click();
    await expect(viewer(page)).toHaveCount(0);
  }
});
