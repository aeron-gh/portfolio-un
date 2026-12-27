import { expect, test, type Page } from '@playwright/test';

test.use({ locale: 'en-US' });

type Hooks = { ubuntu: { launch: (app: string, args?: unknown) => Promise<string> } };
const row = (page: Page, name: string) => page.locator('.window[data-app="settings"] button.adw-row').filter({ hasText: name });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Text Size' });

async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/desktop/?test-apps');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.session')).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).ubuntu.launch('settings', { page: 'universal-access' }));
  await row(page, 'Seeing').click();
}
/** The scales and opacities the dialog goes through, read as soon as it is there. */
async function motion(page: Page) {
  await row(page, 'Text Size').click();
  return dialog(page).evaluate((el) => {
    const frames = el.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes());
    return { scales: frames.map((f) => Number(/scale\((.*)\)/.exec(String(f.transform))?.[1])).filter(Boolean), fades: frames.some((f) => 'opacity' in f) };
  });
}

test('a dialog grows from 80%, a little too far, and settles', async ({ page }) => {
  await open(page);
  const { scales, fades } = await motion(page);
  expect(scales[0]).toBeCloseTo(0.8);
  expect(Math.max(...scales)).toBeGreaterThan(1.015);
  expect(fades).toBe(true);
  await expect.poll(() => dialog(page).evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('the focus goes back as soon as a dialog starts to close, and only once', async ({ page }) => {
  await open(page);
  await motion(page);
  await expect(dialog(page).locator(':focus')).toHaveCount(1);
  const seen = await page.evaluate(async () => {
    const has = () => !!document.querySelector('.sheet');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r));
    const first = [has(), document.activeElement?.textContent?.includes('Text Size')];
    const other = [...document.querySelectorAll<HTMLElement>('button.adw-row')].find((b) => b.textContent!.includes('Cursor Size'))!;
    other.focus();
    while (has()) await new Promise((r) => setTimeout(r, 10));
    return [...first, document.activeElement === other];
  });
  expect(seen).toEqual([true, true, true]);
});

test('in a narrow window a dialog comes from below and is no wider than the window', async ({ page }) => {
  await open(page);
  const win = page.locator('.window[data-app="settings"]');
  const r = (await win.boundingBox())!;
  await page.mouse.move(r.x + r.width + 2, r.y + 300);
  await page.mouse.down();
  await page.mouse.move(r.x + 380, r.y + 300, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await win.boundingBox())!.width).toBeLessThan(400);
  expect((await motion(page)).scales).toEqual([]);
  await expect.poll(() => dialog(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  const [w, d] = [(await win.boundingBox())!, (await dialog(page).boundingBox())!];
  expect([d.x, d.width, d.y + d.height].map(Math.round)).toEqual([w.x, w.width, w.y + w.height].map(Math.round));
});

test('with the choice Reduced Motion a dialog only fades', async ({ page }) => {
  await open(page);
  await page.getByRole('switch', { name: 'Reduced Motion' }).click();
  expect(await motion(page)).toEqual({ scales: [], fades: true });
});
