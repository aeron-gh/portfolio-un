import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { APPS } from '../../src/desktop/apps/registry';
import { ACCENTS } from '../../src/desktop/system/settings';

const A = 'src/desktop/assets';
const S = 'src/desktop/fs/system';

describe('real Ubuntu assets', () => {
  test('os-release is the real 26.04.1 file', () => {
    const os = readFileSync(`${S}/os-release`, 'utf8');
    expect(os).toContain('PRETTY_NAME="Ubuntu 26.04.1 LTS"');
    expect(os).toContain('VERSION_CODENAME=resolute');
    expect(readFileSync(`${S}/lsb-release`, 'utf8')).toContain('DISTRIB_RELEASE=26.04');
  });

  test('default dotfiles come from the bash package', () => {
    expect(readFileSync(`${S}/skel/bashrc`, 'utf8')).toContain('# ~/.bashrc: executed by bash(1) for non-login shells.');
    expect(existsSync(`${S}/skel/profile`)).toBe(true);
    expect(existsSync(`${S}/skel/bash_logout`)).toBe(true);
  });

  test('wallpapers are AVIF and at most 250 KB each', () => {
    const files = readdirSync(`${A}/wallpapers`).filter((f) => f.endsWith('.avif'));
    expect(files).toContain('ubuntu-light.avif');
    for (const f of files) expect(statSync(`${A}/wallpapers/${f}`).size, f).toBeLessThanOrEqual(250 * 1024);
  });

  test('every wallpaper has its pictures and a small one for Settings', () => {
    const files = new Set(readdirSync(`${A}/wallpapers`));
    const thumbs = readdirSync('src/desktop/apps/settings/thumbs');
    const named = [...readFileSync('src/desktop/system/wallpapers.ts', 'utf8').matchAll(/^  \['[^']+', '([^']+)'(?:, '([^']+)')?\]/gm)];
    expect(named).toHaveLength(19); // ubuntu-wallpapers 26.04.2 lists 19
    for (const [, light, dark] of named) {
      for (const f of [light, dark]) if (f) expect(files.has(`${f}.avif`), f).toBe(true);
      expect(thumbs, light).toContain(`${dark ? light.replace(/-light$/, '') : light}.avif`);
    }
    for (const f of thumbs) expect(statSync(`src/desktop/apps/settings/thumbs/${f}`).size, f).toBeLessThanOrEqual(20 * 1024);
  });

  test('wallpaper placeholders are tiny data URLs', () => {
    const p = JSON.parse(readFileSync(`${A}/wallpapers/placeholders.json`, 'utf8')) as Record<string, string>;
    for (const key of ['light', 'dark']) {
      expect(p[key].startsWith('data:image/webp;base64,')).toBe(true);
      expect(p[key].length).toBeLessThanOrEqual(1500);
    }
  });

  test('the avatar is small', () => {
    expect(statSync(`${A}/avatar.avif`).size).toBeLessThanOrEqual(20 * 1024);
  });

  test('every app a visitor can open has its own icon, as a real image', () => {
    const PNG = [0x89, 0x50, 0x4e, 0x47];
    for (const app of APPS.filter((a) => a.built && !a.testOnly)) {
      // Yaru stores some icons as symlinks: fetched raw, the "icon" would be a line of text.
      const bytes = readFileSync(`${A}/icons/apps/${app.icon}.png`);
      expect([...bytes.subarray(0, 4)], app.icon).toEqual(PNG);
    }
  });

  test('every icon the shell uses is present', () => {
    const needed = [
      'places/user-trash.png',
      'places/distributor-logo-symbolic.svg',
      'mimetypes/text-x-generic.png',
      'actions/go-next-symbolic.svg',
      'status/network-wireless-signal-excellent-symbolic.svg',
      'status/audio-volume-high-symbolic.svg',
      'status/battery-level-100-charged-symbolic.svg', 'status/battery-level-50-symbolic.svg', 'status/battery-level-50-charging-symbolic.svg',
    ];
    const missing = needed.filter((p) => !existsSync(`${A}/icons/${p}`));
    expect(missing).toEqual([]);
  });

  test('every icon the interaction layer uses is present', () => {
    const needed = [
      'actions/view-app-grid-ubuntu-symbolic.svg', 
      'status/network-wireless-disabled-symbolic.svg', 'status/network-wireless-no-route-symbolic.svg',
      'status/power-profile-power-saver-symbolic.svg', 'status/power-profile-performance-symbolic.svg',
      'status/night-light-symbolic.svg', 'status/notifications-disabled-symbolic.svg', 'status/airplane-mode-symbolic.svg',
      'status/audio-volume-muted-symbolic.svg', 'status/audio-volume-low-symbolic.svg', 'status/audio-volume-medium-symbolic.svg', 'status/audio-volume-overamplified-symbolic.svg',
      'status/user-trash-full.png', 'mimetypes/application-x-executable.png',
      'status/message-indicator-symbolic.svg',
      'actions/cog-wheel-symbolic.svg',
      'org.gnome.Settings/org.gnome.Settings-accessibility-symbolic.svg',
    ];
    const missing = needed.filter((p) => !existsSync(`${A}/icons/${p}`));
    expect(missing).toEqual([]);
  });

  test('an icon only a later-loaded part draws is kept with it, so the login does not load its address', () => {
    const names = (dir: string) => readdirSync(dir).map((f) => f.replace('-symbolic.svg', '')).sort();
    expect(names('src/desktop/shell/icons')).toEqual([
      'accessibility-bounce-keys', 'accessibility-high-contrast', 'accessibility-large-text', 'accessibility-menu', 'accessibility-mouse-keys', 'accessibility-screen-reader', 'accessibility-slow-keys', 'accessibility-sticky-keys', 'accessibility-visual-alerts', 'accessibility-zoom', 'application-vnd.snap', 'bluetooth-active', 'bluetooth-disabled', 'check', 'dark-mode', 'display-brightness', 'group-collapse', 'input-keyboard', 'media-playback-pause', 'network-wireless', 'network-wireless-encrypted', 'no-notifications', 'notification-expand', 'object-select',
      'org.gnome.Settings', 'ornament-check', 'ornament-dot-checked', 'ornament-dot-unchecked', 'pan-end', 'pan-start', 'power-profile-balanced', 'preview-close', 'record-screen', 'screenshooter', 'system-lock-screen', 'system-log-out', 'system-reboot', 'system-shutdown', 'window-close',
    ]);
    expect(names('src/desktop/apps/icons')).toEqual([
      'check-outlined', 'document-edit', 'document-open', 'document-open-recent', 'edit-clear', 'edit-copy', 'edit-find', 'edit-find-replace', 'emblem-system', 'go-down', 'go-up', 'info-outline', 'open-menu', 'pan-down', 'tab-new',
      'value-decrease', 'value-increase', 'view-conceal', 'view-reveal', 'window-maximize', 'window-minimize', 'window-restore', 'zoom-in', 'zoom-out',
    ]);
    expect(names('src/desktop/boot/icons')).toEqual(['avatar-default']);
    // Drawn by the shell or by a boot screen, one of these would be a blank square.
    const early = ['TopBar', 'Dock', 'DesktopIcons', 'Session'].map((f) => `shell/${f}`).concat('boot/Login', 'boot/Lock');
    const code = early.map((f) => readFileSync(`src/desktop/${f}.svelte`, 'utf8')).join();
    for (const n of [...names('src/desktop/shell/icons'), ...names('src/desktop/apps/icons'), ...names('src/desktop/boot/icons')]) expect(code, n).not.toContain(`'${n}-symbolic'`);
  });

  test('every accent but orange has the same coloured icons, one for each size its orange one is drawn at', () => {
    const files = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.includes('.')).sort();
    const coloured = (f: string) => /^(folder|user-(home|desktop))/.test(f);
    const places = ['48', '256'].flatMap((size) => readdirSync(`src/desktop/apps/files/icons/${size}`).filter(coloured).map((f) => `${size}/${f}`));
    const app = [...readdirSync('src/desktop/shell/dock-icons'), '48', '32@1x'].map((size) => `${size}/org.gnome.Nautilus.png`);
    expect(readdirSync(`${A}/accents`).sort()).toEqual(Object.keys(ACCENTS).filter((a) => a !== 'orange').sort());
    for (const accent of readdirSync(`${A}/accents`)) expect(files(`${A}/accents/${accent}`), accent).toEqual([...places, ...app].sort());
  });

  test('every SVG declares the SVG namespace, or a browser cannot draw it', () => {
    // GTK's loader accepts an SVG without it (libadwaita's adw-external-link.svg); a browser shows nothing.
    const svgs = (readdirSync('src/desktop', { recursive: true }) as string[]).filter((f) => f.endsWith('.svg'));
    expect(svgs.length).toBeGreaterThan(80);
    for (const f of svgs) {
      expect(readFileSync(`src/desktop/${f}`, 'utf8'), f).toMatch(/xmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/);
    }
  });

  test('every icon is a real image, not a git symlink saved as text', () => {
    const files = (readdirSync(`${A}/icons`, { recursive: true }) as string[]).filter((f) => /\.(svg|png)$/.test(f));
    expect(files.length).toBeGreaterThan(30);
    const bad = files.filter((f) => {
      const head = readFileSync(`${A}/icons/${f}`).subarray(0, 8);
      return f.endsWith('.png') ? head.toString('latin1') !== '\x89PNG\r\n\x1a\n' : !/^<(\?xml|svg)/.test(head.toString('utf8'));
    });
    expect(bad).toEqual([]);
  });

  test('credits name every licence and the trademark note', () => {
    const c = readFileSync(`${A}/CREDITS.md`, 'utf8');
    expect(c).toContain('CC BY-SA 4.0');
    expect(c).toContain('CC BY-SA 3.0');
    expect(c).toContain('Not affiliated with or endorsed by Canonical Ltd.');
  });
});
