import { expect, test } from '@playwright/test';

test('icons downloaded by boot, login and session are at most 54 KB', async ({ page }) => {
  const sizes = new Map<string, number>();
  const pending: Promise<void>[] = [];
  page.on('response', (res) => {
    if (!/\/_astro\/.+\.(svg|png|webp)$/.test(new URL(res.url()).pathname)) return;
    pending.push(res.body().then((b) => void sizes.set(res.url(), b.length)));
  });
  await page.goto('/desktop/');
  await page.locator('.gdm-user').click();
  await page.keyboard.press('Enter');
  await expect(page.locator('.desktop-icon').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await Promise.all(pending);
  const total = [...sizes.values()].reduce((a, b) => a + b, 0);
  expect(total).toBeLessThanOrEqual(54 * 1024); // the dock's Firefox icon is a 13 KB lossless PNG
});

test('each code-split surface is its own file, at most 25 KB gzipped (Files 30 KB)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { gzipSync } = await import('node:zlib');
  const dir = 'dist/_astro';
  const files = readdirSync(dir);
  // Each of these loads only when first used; if one became part of the first download, its file would be missing.
  // Apps too: each app is its own file, and the shared header bar loads with the first app, not at start.
  // Files' search code loads when first used, and its drag code when a view opens: both apart from Files.
  const surfaces = ['Help', 'Overview', 'QuickSettings', 'DateMenu', 'Banner', 'EndSessionDialog', 'AuthPrompt', 'PasswordEntry', 'Lock', 'PopupMenu', 'GtkMenu', 'RenamePopover', 'Switcher', 'tiling-list', 'Dialog', 'PowerOff', 'desktop-menu', 'set-background', 'accent-icons', 'TextEditor', 'HeaderBar', 'Files', 'search', 'dnd', 'DesktopIcons', 'HotCorner', 'DockMenu', 'DocumentViewer', 'AppCenter', 'ImageViewer', 'Terminal', 'Firefox', 'panels', 'FindBar', 'AboutFirefox', 'Settings', 'Appearance', 'Panel', 'WiFi', 'NetworkOptions', 'Network', 'VpnEditor', 'OnlineAccounts', 'Sharing', 'Color', 'Printers', 'Wellbeing', 'Accessibility', 'StatusMenus', 'Multitasking', 'UbuntuDesktop', 'DockDialog', 'HiddenNetwork', 'Hotspot', 'Bluetooth', 'Displays', 'Sound', 'Power', 'Notifications', 'NightLight', 'WellbeingWatch', 'ShortcutsDialog', 'wallpapers'];
  // Files is the largest app, as Nautilus is, and all of it is needed when it opens.
  const limit = (name: string) => (name === 'Files' ? 30 : 25) * 1024;
  for (const name of surfaces) {
    const file = files.find((f) => f.startsWith(`${name}.`) && f.endsWith('.js'));
    expect(file, name).toBeDefined();
    expect(gzipSync(readFileSync(`${dir}/${file}`)).length, name).toBeLessThanOrEqual(limit(name));
  }
});
