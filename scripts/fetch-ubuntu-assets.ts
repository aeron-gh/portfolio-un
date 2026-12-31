// One-time: fetches real Ubuntu 26.04 assets from pinned sources and writes them into src/desktop/.
// The outputs are committed. Needs: bsdtar, tar (zstd), ImageMagick (`magick`), libavif (`avifenc`).
// Run: bun scripts/fetch-ubuntu-assets.ts
import { $ } from 'bun';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const ARCHIVE = 'http://archive.ubuntu.com/ubuntu/pool/main';
const DEBS = {
  wallpapers: `${ARCHIVE}/u/ubuntu-wallpapers/ubuntu-wallpapers_26.04.2_all.deb`,
  baseFiles: `${ARCHIVE}/b/base-files/base-files_14ubuntu6.2_amd64.deb`,
  bash: `${ARCHIVE}/b/bash/bash_5.3-2ubuntu1_amd64.deb`,
};
const YARU = 'https://raw.githubusercontent.com/ubuntu/yaru/7f18973e05607c609c4b972f0dd9bff36fa2a13e/icons/Yaru';
// GNOME Shell's own icons (dark mode, menu ornaments, …), as Yaru ships them.
const YARU_SHELL = 'https://raw.githubusercontent.com/ubuntu/yaru/7f18973e05607c609c4b972f0dd9bff36fa2a13e/gnome-shell/src/data/icons';
const BATTERY = Array.from({ length: 11 }, (_, i) => i * 10).flatMap((n) => [
  `scalable/status/battery-level-${n}-symbolic.svg`,
  n === 100 ? 'scalable/status/battery-level-100-charged-symbolic.svg' : `scalable/status/battery-level-${n}-charging-symbolic.svg`,
]);
const ICONS = [
  '48x48@2x/places/user-trash.png',
  '48x48@2x/mimetypes/text-x-generic.png',
  'scalable/places/distributor-logo-symbolic.svg',
  'scalable/actions/go-next-symbolic.svg',
  'scalable/status/network-wireless-signal-excellent-symbolic.svg',
  'scalable/status/audio-volume-high-symbolic.svg',
  'scalable/actions/view-app-grid-ubuntu-symbolic.svg',
  'scalable/ui/pan-start-symbolic.svg',
  'scalable/ui/pan-end-symbolic.svg',
  'scalable/status/network-wireless-disabled-symbolic.svg',
  'scalable/status/network-wireless-no-route-symbolic.svg',
  'scalable/status/power-profile-balanced-symbolic.svg',
  'scalable/status/power-profile-power-saver-symbolic.svg',
  'scalable/status/power-profile-performance-symbolic.svg',
  'scalable/status/night-light-symbolic.svg',
  'scalable/status/notifications-disabled-symbolic.svg',
  'scalable/status/airplane-mode-symbolic.svg',
  'scalable/status/audio-volume-muted-symbolic.svg',
  'scalable/status/audio-volume-low-symbolic.svg',
  'scalable/status/audio-volume-medium-symbolic.svg',
  'scalable/org.gnome.Settings/org.gnome.Settings-accessibility-symbolic.svg',
  'scalable/devices/network-wireless-symbolic.svg',
  '48x48@2x/status/user-trash-full.png',
  '48x48@2x/mimetypes/application-x-executable.png',
  '48x48@2x/apps/org.gnome.TextEditor.png',
  '48x48@2x/apps/org.gnome.Yelp.png',
  '48x48@2x/apps/org.gnome.Nautilus.png',
  '48x48@2x/apps/org.gnome.Settings.png',
  ...BATTERY,
];
/** Drawn by Quick Settings and the Overview's search only. */
const PANEL_ICONS = [
  'scalable/actions/object-select-symbolic.svg', 'scalable/ui/window-close-symbolic.svg',
  'scalable/actions/system-lock-screen-symbolic.svg',
  'scalable/actions/system-shutdown-symbolic.svg',
  'scalable/status/bluetooth-active-symbolic.svg',
  'scalable/status/bluetooth-disabled-symbolic.svg',
  'scalable/status/display-brightness-symbolic.svg',
  'scalable/devices/input-keyboard-symbolic.svg',
  'scalable/status/network-wireless-encrypted-symbolic.svg',
  'scalable/mimetypes/application-vnd.snap-symbolic.svg',
  ...['media-playback-pause', 'system-log-out', 'system-reboot'].map((name) => `scalable/actions/${name}-symbolic.svg`),
];
/** Drawn by apps only, so they are kept apart from the icons the login loads. */
const APP_ICONS = [
  'scalable/actions/document-open-recent-symbolic.svg',
  'scalable/actions/document-edit-symbolic.svg',
  'scalable/actions/edit-find-symbolic.svg',
  'scalable/actions/document-open-symbolic.svg',
  'scalable/actions/edit-clear-symbolic.svg',
  'scalable/actions/edit-copy-symbolic.svg',
  'scalable/actions/edit-find-replace-symbolic.svg',
  'scalable/actions/go-down-symbolic.svg',
  'scalable/actions/go-up-symbolic.svg',
  'scalable/actions/open-menu-symbolic.svg',
  'scalable/actions/zoom-in-symbolic.svg',
  'scalable/actions/zoom-out-symbolic.svg',
  'scalable/emblems/emblem-system-symbolic.svg',
  'scalable/status/info-outline-symbolic.svg',
  'scalable/ui/pan-down-symbolic.svg',
  'scalable/ui/tab-new-symbolic.svg',
  'scalable/ui/window-maximize-symbolic.svg',
  'scalable/ui/window-minimize-symbolic.svg',
  'scalable/ui/window-restore-symbolic.svg',
  'scalable/actions/value-decrease-symbolic.svg',
  'scalable/actions/value-increase-symbolic.svg',
  'scalable/actions/view-conceal-symbolic.svg',
  'scalable/actions/view-reveal-symbolic.svg',
  'scalable/ui/check-outlined-symbolic.svg',
];
const SHELL_ICONS = [
  'scalable/status/no-notifications-symbolic.svg',
  'scalable/actions/ornament-check-symbolic.svg',
  'scalable/actions/ornament-dot-checked-symbolic.svg',
  'scalable/actions/ornament-dot-unchecked-symbolic.svg',
  'scalable/actions/preview-close-symbolic.svg',
  'scalable/status/message-indicator-symbolic.svg',
  'scalable/actions/group-collapse-symbolic.svg',
  'scalable/actions/notification-expand-symbolic.svg',
  'scalable/actions/cog-wheel-symbolic.svg',
];

/** The other wallpapers Settings offers: our name → the file in ubuntu-wallpapers. */
const WALLPAPERS = {
  anomaly: 'iryge-Anomaly.png',
  'ask-a-friend': 'osselo-Ask_a_friend.jpg',
  'big-dipper': 'mizuno-as-Big_Dipper.jpg',
  bluebells: 'mendhak-Bluebells_Suspended_In_Time.jpg',
  'electric-veins': 'vale1ntin0omf-Electric_Veins_of_the_Storm.jpg',
  'flying-boxes-light': 'endycal-Flying_Boxes_Light.png',
  'flying-boxes-dark': 'endycal-Flying_Boxes_Dark.png',
  'low-poly-raccoon-light': 'moskalenko-v-Low_poly_Raccoon_Light.webp',
  'low-poly-raccoon-dark': 'moskalenko-v-Low_poly_Raccoon_Very_Dark.webp',
  'raccoon1-light': 'jdituicha-raccoon1-light.jpg',
  'raccoon1-dark': 'jdituicha-raccoon1-dark.jpg',
  'red-acer': 'mendhak-Red_Acer.jpg',
  'simple-raccoon-light': 'cnusr25-Simple_Raccoon_Light.png',
  'simple-raccoon-dark': 'cnusr25-Simple_Raccoon_Dark.png',
  'snowy-ubuntu-light': 'moskalenko-v-Snowy_Ubuntu_Light.webp',
  'snowy-ubuntu-dark': 'moskalenko-v-Snowy_Ubuntu_Dark.webp',
  'twin-brothers': 'rubenslp-Twin_brothers.png',
  'coffee-mug-light': 'ezspain-Ubuntu_Coffee_Mug_Light.png',
  'coffee-mug-dark': 'ezspain-Ubuntu_Coffee_Mug_Dark.png',
  'ubuntu-greyscale': 'ubuntu-default-greyscale-wallpaper.png',
  vor: 'manuej-Vor.jpg',
  'winter-grand-triangle': 'mizuno-as-Winter_Grand_Triangle.jpg',
};

const OUT = 'src/desktop/assets';
const SYS = 'src/desktop/fs/system';
const tmp = mkdtempSync(join(tmpdir(), 'ubuntu-assets-'));

async function download(url: string, to: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  mkdirSync(dirname(to), { recursive: true });
  // Buffer first: Bun 1.4.0 hangs when streaming a multi-MB response straight to a file.
  await Bun.write(to, await res.arrayBuffer());
}

/** A .deb is an ar archive holding data.tar.*; extract `paths` from it into `dir`. */
async function unpack(debUrl: string, dir: string, paths: string[]) {
  const deb = join(tmp, `${Math.random().toString(36).slice(2)}.deb`);
  await download(debUrl, deb);
  mkdirSync(dir, { recursive: true });
  await $`bsdtar -xf ${deb} -C ${dir}`;
  const data = readdirSync(dir).find((f) => f.startsWith('data.tar'));
  if (!data) throw new Error(`no data.tar in ${debUrl}`);
  await $`tar -xf ${join(dir, data)} -C ${dir} ${paths}`;
}

/** Any picture → AVIF at most 2560 px wide and under 250 KB (quality steps down only when needed). */
async function toAvif(src: string, out: string) {
  const png = join(tmp, 'resized.png');
  await $`magick ${src} -resize ${'2560x2560>'} ${png}`;
  for (const q of [60, 52, 45, 38, 32, 27, 22]) {
    await $`avifenc --speed 6 -q ${q} ${png} ${out}`.quiet();
    if (statSync(out).size <= 250 * 1024) return;
  }
  throw new Error(`${out} is still over 250 KB`);
}

/** A 32×18 blurred WebP data URL, shown while the real wallpaper loads. */
async function placeholder(src: string): Promise<string> {
  const out = join(tmp, 'placeholder.webp');
  await $`magick ${src} -resize 32x18! -blur 0x1 -quality 50 ${out}`;
  return `data:image/webp;base64,${readFileSync(out).toString('base64')}`;
}

// 1. Wallpapers: Ubuntu (light) and Ubuntu Dark, as listed in ubuntu-wallpapers.xml.
const wp = join(tmp, 'wallpapers');
await unpack(DEBS.wallpapers, wp, ['./usr/share/backgrounds/warty-final-ubuntu.png', './usr/share/backgrounds/ubuntu-wallpaper-d.png']);
const light = join(wp, 'usr/share/backgrounds/warty-final-ubuntu.png');
const dark = join(wp, 'usr/share/backgrounds/ubuntu-wallpaper-d.png');
mkdirSync(`${OUT}/wallpapers`, { recursive: true });
await toAvif(light, `${OUT}/wallpapers/ubuntu-light.avif`);
await toAvif(dark, `${OUT}/wallpapers/ubuntu-dark.avif`);
writeFileSync(`${OUT}/wallpapers/placeholders.json`, `${JSON.stringify({ light: await placeholder(light), dark: await placeholder(dark) }, null, 2)}\n`);

// 1b. The other wallpapers, and a small picture of each for Settings: half light, half dark when there are two.
const backgrounds = join(wp, 'usr/share/backgrounds');
await $`tar -xf ${join(wp, readdirSync(wp).find((f) => f.startsWith('data.tar'))!)} -C ${wp} ${Object.values(WALLPAPERS).map((f) => `./usr/share/backgrounds/${f}`)}`;
const sources: Record<string, string> = { 'ubuntu-light': light, 'ubuntu-dark': dark };
for (const [name, file] of Object.entries(WALLPAPERS)) {
  sources[name] = join(backgrounds, file);
  await toAvif(sources[name], `${OUT}/wallpapers/${name}.avif`);
}
const THUMBS = 'src/desktop/apps/settings/thumbs';
mkdirSync(THUMBS, { recursive: true });
async function thumbnail(name: string, left: string, right?: string) {
  const [a, b] = [join(tmp, 'thumb.png'), join(tmp, 'thumb-dark.png')];
  await $`magick ${left} -resize 288x216^ -gravity center -extent 288x216 ${a}`;
  if (right) {
    await $`magick ${right} -resize 288x216^ -gravity center -extent 288x216 +gravity -crop 144x216+144+0 +repage ${b}`;
    await $`magick ${a} ${b} -gravity east -composite ${a}`;
  }
  await $`avifenc --speed 4 -q 62 ${a} ${THUMBS}/${name}.avif`.quiet();
}
for (const [name, file] of Object.entries(sources)) {
  if (name.endsWith('-light') && sources[name.replace(/light$/, 'dark')]) await thumbnail(name.replace(/-light$/, ''), file, sources[name.replace(/light$/, 'dark')]);
  else if (!name.endsWith('-dark')) await thumbnail(name, file);
}
await thumbnail('ubuntu-light', light);
await thumbnail('ubuntu-dark', dark);

// 2. System files (base-files 14ubuntu6.2 = 26.04.1) and default dotfiles (bash 5.3-2ubuntu1).
const bf = join(tmp, 'base-files');
await unpack(DEBS.baseFiles, bf, ['./usr/lib/os-release', './etc/lsb-release', './etc/issue', './usr/share/pixmaps/ubuntu-logo-text.svg', './usr/share/pixmaps/ubuntu-logo-text-dark.svg']);
mkdirSync(`${SYS}/skel`, { recursive: true });
copyFileSync(join(bf, 'usr/lib/os-release'), `${SYS}/os-release`);
copyFileSync(join(bf, 'etc/lsb-release'), `${SYS}/lsb-release`);
copyFileSync(join(bf, 'etc/issue'), `${SYS}/issue`);
for (const f of ['ubuntu-logo-text.svg', 'ubuntu-logo-text-dark.svg']) copyFileSync(join(bf, 'usr/share/pixmaps', f), `src/desktop/apps/settings/art/${f}`);
const bash = join(tmp, 'bash');
await unpack(DEBS.bash, bash, ['./etc/skel/.bashrc', './etc/skel/.profile', './etc/skel/.bash_logout']);
for (const f of ['bashrc', 'profile', 'bash_logout']) copyFileSync(join(bash, 'etc/skel', `.${f}`), `${SYS}/skel/${f}`);

/** Raw GitHub serves a git symlink as a short text file holding the target path: follow it to the real icon. */
async function downloadIcon(rel: string, to: string, hops = 3, base = YARU): Promise<void> {
  const res = await fetch(`${base}/${rel}`);
  if (!res.ok) throw new Error(`${res.status} ${rel}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const target = new TextDecoder().decode(bytes.subarray(0, 200)).trim();
  if (bytes.length < 200 && /^[\w./-]+\.(svg|png)$/.test(target)) {
    if (hops === 0) throw new Error(`too many symlinks: ${rel}`);
    return downloadIcon(join(dirname(rel), target), to, hops - 1, base);
  }
  mkdirSync(dirname(to), { recursive: true });
  await Bun.write(to, bytes);
}

/** The same pixels as lossless WebP, about a third smaller. */
async function pack(png: string) {
  await $`magick ${png} -strip -quality 100 -define webp:lossless=true -define webp:method=6 ${png.replace(/png$/, 'webp')}`;
  rmSync(png);
}

// 3. Yaru icons (CC BY-SA 4.0), pinned commit. Saved without the size folder: icons/<category>/<name>.
for (const rel of ICONS) {
  const to = `${OUT}/icons/${rel.replace(/^(48x48@2x|scalable)\//, '')}`;
  await downloadIcon(rel, to);
  if (to.endsWith('.png')) await pack(to);
}
for (const rel of PANEL_ICONS) await downloadIcon(rel, `src/desktop/shell/icons/${rel.slice(rel.lastIndexOf('/') + 1)}`);
for (const name of ['dark-mode', 'record-screen', ...['high-contrast', 'zoom', 'large-text', 'screen-reader', 'visual-alerts', 'sticky-keys', 'slow-keys', 'bounce-keys', 'mouse-keys', 'menu'].map((n) => `accessibility-${n}`)]) await downloadIcon(`scalable/actions/${name}-symbolic.svg`, `src/desktop/shell/icons/${name}-symbolic.svg`, 3, YARU_SHELL);
// The Shell fills every shape of a symbolic icon, also this dot.
const DOT = 'src/desktop/shell/icons/accessibility-bounce-keys-symbolic.svg';
writeFileSync(DOT, readFileSync(DOT, 'utf8').replace('fill:none;fill-opacity:1', 'fill:#808080;fill-opacity:1'));
// The dock's icons at its other sizes: Yaru draws each one anew.
for (const [size, dir] of [['16', '16x16@2x'], ['24', '24x24@2x'], ['32', '32x32@2x'], ['256', '256x256']]) {
  for (const rel of ['apps/org.gnome.Loupe', 'apps/org.gnome.Nautilus', 'apps/org.gnome.Papers', 'apps/org.gnome.Ptyxis', 'apps/org.gnome.Settings', 'apps/org.gnome.TextEditor', 'apps/org.gnome.Yelp', 'places/user-trash', 'status/user-trash-full']) {
    await downloadIcon(`${dir}/${rel}.png`, `src/desktop/shell/dock-icons/${size}/${rel.slice(rel.indexOf('/') + 1)}.png`);
  }
}
for (const rel of APP_ICONS) await downloadIcon(rel, `src/desktop/apps/icons/${rel.slice(rel.lastIndexOf('/') + 1)}`);
for (const rel of SHELL_ICONS) {
  await downloadIcon(rel, `${OUT}/icons/${rel.replace(/^scalable\//, '')}`, 3, YARU_SHELL);
}

// 3b. Icons an app ships itself or uses only inside its window, saved next to that app (loaded with it, not at start).
const TEXT_EDITOR = 'https://gitlab.gnome.org/GNOME/gnome-text-editor/-/raw/50.1';
const LIBADWAITA = 'https://gitlab.gnome.org/GNOME/libadwaita/-/raw/1.9.2';
for (const [url, to] of [
  [`${TEXT_EDITOR}/data/icons/hicolor/scalable/actions/document-modified-symbolic.svg`, 'src/desktop/apps/text-editor/icons/document-modified-symbolic.svg'],
  [`${YARU}/scalable/apps/org.gnome.TextEditor-symbolic.svg`, 'src/desktop/apps/text-editor/icons/org.gnome.TextEditor-symbolic.svg'],
  [`${LIBADWAITA}/src/stylesheet/assets/check-symbolic.svg`, 'src/desktop/apps/adw/assets/check-symbolic.svg'],
  [`${LIBADWAITA}/src/stylesheet/assets/bullet-symbolic.svg`, 'src/desktop/apps/adw/assets/bullet-symbolic.svg'],
  [`${LIBADWAITA}/src/icons/adw-external-link.svg`, 'src/desktop/apps/adw/assets/adw-external-link-symbolic.svg'],
  [`${LIBADWAITA}/src/icons/adw-entry-edit.svg`, 'src/desktop/apps/adw/assets/adw-entry-edit-symbolic.svg'],
  [`${YARU}/scalable/actions/adw-entry-apply-symbolic.svg`, 'src/desktop/apps/adw/assets/adw-entry-apply-symbolic.svg'],
  [`${YARU}/scalable/actions/go-previous-symbolic.svg`, 'src/desktop/apps/adw/assets/go-previous-symbolic.svg'],
  [`${YARU}/scalable/status/avatar-default-symbolic.svg`, 'src/desktop/boot/icons/avatar-default-symbolic.svg'],
  [`${YARU}/256x256/apps/org.gnome.TextEditor.png`, 'src/desktop/apps/text-editor/icons/org.gnome.TextEditor.png'],
]) {
  await download(url, to);
}
// In Yaru this one is a link to filemanager-app.png, which downloadIcon follows.
await downloadIcon('256x256/apps/org.gnome.Nautilus.png', 'src/desktop/apps/files/icons/org.gnome.Nautilus.png');
// Help: what its window draws, and the kinds of pages.
for (const rel of ['actions/go-next', 'actions/go-previous', 'actions/edit-delete', 'places/user-bookmarks', 'status/computer-fail', 'status/dialog-question', 'status/yelp-page', 'status/yelp-page-problem', 'status/yelp-page-task', 'categories/yelp-page-tip', 'actions/yelp-page-ui', 'emblems/yelp-page-video']) {
  await downloadIcon(`scalable/${rel}-symbolic.svg`, `src/desktop/apps/help/icons/${rel.slice(rel.indexOf('/') + 1)}-symbolic.svg`);
}
// Files: every file icon at both sizes it can be drawn at, and the symbolic icons only its window uses.
const FILES = 'src/desktop/apps/files/icons';
for (const rel of [
  'places/folder', 'places/folder-documents', 'places/folder-download', 'places/folder-music', 'places/folder-pictures',
  'places/folder-publicshare', 'places/folder-templates', 'places/folder-videos', 'places/user-home', 'places/user-desktop',
  'places/user-trash', 'status/user-trash-full', 'mimetypes/text-x-generic', 'mimetypes/text-markdown', 'mimetypes/text-x-script',
  'mimetypes/application-pdf', 'mimetypes/image-x-generic', 'mimetypes/application-json', 'mimetypes/application-javascript',
  'mimetypes/application-x-desktop', 'mimetypes/application-octet-stream',
]) {
  const name = rel.slice(rel.indexOf('/') + 1);
  await downloadIcon(`48x48@2x/${rel}.png`, `${FILES}/48/${name}.png`);
  // Two of the big ones load with the desktop: lossless WebP has the same pixels in half the bytes.
  const big = `${FILES}/256/${name}`;
  await downloadIcon(`256x256/${rel}.png`, `${big}.png`);
  await $`magick ${big}.png -strip -quality 100 -define webp:lossless=true -define webp:method=6 -define webp:exact=true ${big}.webp`;
  rmSync(`${big}.png`);
}
// The folders and the Files icon in each accent's own icon theme, but for orange's, which is plain Yaru.
const ACCENT_THEMES = { blue: 'blue', teal: 'prussiangreen', green: 'olive', yellow: 'yellow', red: 'red', pink: 'magenta', purple: 'purple', slate: 'sage', brown: 'wartybrown' };
for (const [accent, theme] of Object.entries(ACCENT_THEMES)) {
  const to = `${OUT}/accents/${accent}`;
  for (const [size, dir] of [['16', '16x16@2x'], ['24', '24x24@2x'], ['32', '32x32@2x'], ['32@1x', '32x32'], ['48', '48x48@2x'], ['256', '256x256']]) {
    await downloadIcon(`${dir}/apps/org.gnome.Nautilus.png`, `${to}/${size}/org.gnome.Nautilus.png`, 3, `${YARU}-${theme}`);
  }
  for (const name of ['folder', ...['documents', 'download', 'music', 'pictures', 'publicshare', 'templates', 'videos'].map((n) => `folder-${n}`), 'user-home', 'user-desktop']) {
    await downloadIcon(`48x48@2x/places/${name}.png`, `${to}/48/${name}.png`, 3, `${YARU}-${theme}`);
    const big = `${to}/256/${name}`;
    await downloadIcon(`256x256/places/${name}.png`, `${big}.png`, 3, `${YARU}-${theme}`);
    await $`magick ${big}.png -strip -quality 100 -define webp:lossless=true -define webp:method=6 -define webp:exact=true ${big}.webp`;
    rmSync(`${big}.png`);
  }
}
for (const rel of [
  'places/user-home-symbolic', 'actions/bookmark-new-symbolic', 'status/info-outline-symbolic', 'actions/view-more-horizontal-symbolic', 'devices/camera-video-symbolic', 'mimetypes/audio-x-generic-symbolic', 'mimetypes/x-office-spreadsheet-symbolic', 'places/user-desktop-symbolic', 'places/folder-publicshare-symbolic', 'places/folder-templates-symbolic', 'status/starred-symbolic', 'org.gnome.Nautilus/network-computer-symbolic', 'places/user-trash-symbolic',
  'status/user-trash-full-symbolic', 'places/folder-symbolic', 'places/folder-documents-symbolic', 'places/folder-music-symbolic',
  'places/folder-pictures-symbolic', 'places/folder-videos-symbolic', 'places/folder-download-symbolic', 'places/folder-remote-symbolic',
  'devices/drive-harddisk-symbolic', 'actions/edit-find-symbolic', 'actions/sidebar-show-symbolic', 'actions/go-previous-symbolic',
  'actions/go-next-symbolic', 'actions/view-list-symbolic', 'actions/view-grid-symbolic', 'actions/folder-new-symbolic',
  'actions/view-more-symbolic', 'actions/edit-clear-symbolic', 'actions/zoom-in-symbolic', 'actions/zoom-out-symbolic', 'status/non-starred-symbolic', 'ui/pan-up-symbolic',
  'ui/pan-down-symbolic', 'emblems/external-link-symbolic', 'status/folder-open-symbolic', 'actions/document-edit-symbolic',
]) {
  await downloadIcon(`scalable/${rel}.svg`, `${FILES}/sym/${rel.slice(rel.indexOf('/') + 1)}.svg`);
}
await downloadIcon('16x16@2x/emblems/emblem-unreadable.png', `${FILES}/emblem-unreadable.png`);
for (const name of ['nautilus-folder-search-symbolic', 'nautilus-search-filters-symbolic', 'quotation-symbolic', 'rich-text-symbolic', 'image-print-symbolic', 'paper-symbolic', 'cut-symbolic', 'cut-large-symbolic']) {
  await download(`https://gitlab.gnome.org/GNOME/nautilus/-/raw/50.2.2/src/resources/icons/scalable/actions/${name}.svg`, `${FILES}/sym/${name}.svg`);
}

// Settings: one icon for each page of its list.
const SETTINGS = 'src/desktop/apps/settings/icons';
for (const name of [
  'about', 'appearance', 'applications', 'bluetooth', 'color', 'display', 'keyboard', 'mouse', 'multitasking', 'network', 'notifications', 'online-accounts',
  'mobile-network', 'power', 'printers', 'privacy', 'region', 'remote-desktop', 'search', 'sharing', 'sound', 'system', 'time', 'users', 'wacom',
]) await downloadIcon(`scalable/org.gnome.Settings/org.gnome.Settings-${name}-symbolic.svg`, `${SETTINGS}/org.gnome.Settings-${name}-symbolic.svg`);
for (const rel of [
  'scalable/apps/org.gnome.Settings-wellbeing-symbolic.svg', 'scalable/apps/org.gnome.Settings-desktop-sharing-symbolic.svg', 'scalable/categories/preferences-ubuntu-panel-symbolic.svg',
  'scalable/actions/background-selected-symbolic.svg', 'scalable/actions/list-add-symbolic.svg', 'scalable/actions/system-update-symbolic.svg', 'scalable/apps/utilities-terminal-symbolic.svg', '256x256/apps/org.gnome.Settings.png',
  ...['camera-access', 'device-diagnostics', 'device-security', 'location-access', 'screen-lock', 'trash-file-history'].map((name) => `scalable/categories/org.gnome.Settings-${name}-symbolic.svg`),
  ...['input-mouse', 'input-touchpad'].map((name) => `scalable/devices/${name}-symbolic.svg`),
  ...['mouse-test-click', 'mouse-test-scroll', 'view-more', 'edit-delete', 'check-plain'].map((name) => `scalable/actions/${name}-symbolic.svg`),
  'scalable/ui/list-drag-handle-symbolic.svg', 'scalable/status/folder-open-symbolic.svg',
  'scalable/categories/diagnostics-symbolic.svg', 'scalable/status/security-medium-symbolic.svg', 'scalable/status/security-high-symbolic.svg', 'scalable/status/channel-secure-symbolic.svg', 'scalable/actions/help-about-symbolic.svg',
]) await downloadIcon(rel, `${SETTINGS}/${rel.slice(rel.lastIndexOf('/') + 1)}`);

// The pictures for an account, and the words a Remote Desktop password is made of.
const PANELS = 'https://gitlab.gnome.org/GNOME/gnome-control-center/-/raw/50.3/panels';
const CONTROL_CENTER = `${PANELS}/system`;
mkdirSync('src/desktop/apps/settings/faces', { recursive: true });
for (const name of [
  'bicycle', 'book', 'calculator', 'cat', 'coffee2', 'flower2', 'gamepad', 'guitar2', 'headphones', 'hummingbird', 'mountain', 'plane', 'surfer', 'tomatoes', 'tree',
]) {
  await download(`${CONTROL_CENTER}/users/data/faces/${name}.jpg`, join(tmp, `${name}.jpg`));
  await $`magick ${join(tmp, `${name}.jpg`)} -resize 192x192^ -gravity center -extent 192x192 -strip -quality 82 src/desktop/apps/settings/faces/${name}.webp`;
}
await download(`${CONTROL_CENTER}/eff_short_wordlist_2_0.txt`, 'src/desktop/apps/settings/words.txt');

// The Mouse & Touchpad page: white drawings on black that move, and the picture to scroll.
for (const name of [
  'edge-scroll', 'push-areas', 'push-to-click-anywhere', 'scroll-2finger', 'scroll-natural', 'scroll-traditional', 'tap-to-click', 'touch-scroll-natural', 'touch-scroll-traditional',
]) await download(`${PANELS}/mouse/assets/${name}.webm`, `src/desktop/apps/settings/art/${name}.webm`);
await download(`${PANELS}/mouse/scroll-test.svg`, 'src/desktop/apps/settings/art/scroll-test.svg');

// GTK 4.22's own symbolic format ("grappa") leaves out the SVG namespace and paints with a GTK-only reference;
// browsers need both fixed. The drawing is unchanged.
for (const ext of ['external-link', 'entry-edit'].map((n) => `src/desktop/apps/adw/assets/adw-${n}-symbolic.svg`))
  writeFileSync(ext, readFileSync(ext, 'utf8').replace('<svg xmlns:cc=', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:cc=').replace('stroke="url(&quot;#gpa:foreground&quot;) rgb(0,0,0)"', 'stroke="#000"'));

// 4. Owner avatar: 256 px head-and-shoulders square from the old site's 1600x900 photo
//    (a centre crop leaves the face too small for the 48 px login circle).
const avatarPng = join(tmp, 'avatar.png');
await $`magick scripts/sources/abhishek.jpeg -crop 520x520+589+50 +repage -resize 256x256 ${avatarPng}`;
await $`avifenc --speed 6 -q 60 ${avatarPng} ${OUT}/avatar.avif`.quiet();

console.log('ubuntu assets: done');
