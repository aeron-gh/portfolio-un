// Every app the desktop knows. Real apps ship later (built: false keeps them out of the dock, the app grid and
// search). Two hidden test apps exist only with ?test-apps in the URL, so tests can drive real windows.
import type { Component } from 'svelte';

export type AppId =
  | 'firefox' | 'files' | 'terminal' | 'text-editor' | 'music' | 'app-center' | 'help' | 'settings'
  | 'image-viewer' | 'document-viewer' | 'test-window' | 'test-utility';

export type AppProps = { winId: string; args?: unknown };

export type AppEntry = {
  id: AppId;
  name: string;
  /** Yaru icon name. */
  icon: string;
  keywords?: string[];
  built: boolean;
  testOnly?: boolean;
  folder?: 'Utilities';
  window: { w: number; h: number; minW: number; minH: number };
  /** One window at most: opening the app again brings it forward, and hands it the new arguments. */
  single?: boolean;
  /** The first size when it opens with no file, if that differs. */
  empty?: { w: number; h: number };
  load?: () => Promise<{ default: Component<AppProps> }>;
  /** Opens a file in this app when a new window is not always the answer (a tab in the window already open). */
  open?: (path: string) => Promise<void>;
  /** A GTK3 app: its window gets Yaru's GTK3 decoration (square bottom corners, GTK3's shadow). */
  gtk3?: boolean;
  /** The launcher's desktop actions (Actions= in its .desktop file), listed in the dock menu. */
  actions?: { id: string; label: string }[];
  /** It comes as a snap: the dock menu offers App Details. */
  snap?: boolean;
};

const NORMAL = { w: 900, h: 640, minW: 360, minH: 240 };

export const APPS: AppEntry[] = [
  {
    id: 'firefox', name: 'Firefox', icon: 'firefox', keywords: ['web', 'browser', 'internet'], built: true, gtk3: true, snap: true,
    window: { w: 1280, h: 1040, minW: 500, minH: 120 }, // Firefox's first size (browser-init.js), then fitted to the screen
    load: () => import('./firefox/Firefox.svelte'),
    open: (target) => import('./firefox/session.svelte').then((m) => m.open(target)),
    // ponytail: only New Window works, a private window and the profile manager are not built
    actions: [{ id: 'new-window', label: 'New Window' }, { id: 'new-private-window', label: 'New Private Window' }, { id: 'open-profile-manager', label: 'Open Profile Manager' }],
  },
  {
    id: 'files', name: 'Files', icon: 'org.gnome.Nautilus', keywords: ['folder', 'manager', 'explore'], built: true,
    window: { w: 890, h: 550, minW: 360, minH: 380 },
    load: () => import('./files/Files.svelte'),
    open: (path) => import('./files/session.svelte').then((m) => m.openLocation(path)),
  },
  {
    id: 'terminal', name: 'Terminal', icon: 'org.gnome.Ptyxis', keywords: ['shell', 'prompt', 'command'], built: true,
    window: { w: 652, h: 489, minW: 360, minH: 294 }, // 80 × 24 cells of 8 × 18px, so it does not jump when the font arrives
    load: () => import('./terminal/Terminal.svelte'),
  },
  {
    id: 'text-editor', name: 'Text Editor', icon: 'org.gnome.TextEditor', keywords: ['text', 'edit', 'notes'], built: true,
    window: { w: 700, h: 520, minW: 360, minH: 240 }, // editor-window.c's default size, width-request 360
    load: () => import('./text-editor/TextEditor.svelte'),
    open: (path) => import('./text-editor/session.svelte').then((m) => m.openDocument(path)),
  },
  { id: 'music', name: 'Music', icon: 'spotify-client', keywords: ['songs', 'playlist', 'spotify'], built: false, window: NORMAL },
  {
    id: 'app-center', name: 'App Center', icon: 'snap-store', keywords: ['software', 'install', 'store'], built: true, snap: true, single: true,
    window: { w: 1280, h: 800, minW: 800, minH: 600 }, // my_application.cc, less its 52px of libhandy shadow
    load: () => import('./app-center/AppCenter.svelte'),
  },
  { id: 'help', name: 'Help', icon: 'org.gnome.Yelp', keywords: ['documentation', 'manual'], built: false, window: NORMAL },
  {
    // testOnly until enough of its pages are built.
    id: 'settings', name: 'Settings', icon: 'org.gnome.Settings', keywords: ['preferences', 'settings'], built: true, testOnly: true, single: true,
    window: { w: 980, h: 640, minW: 360, minH: 200 }, // cc-window.blp
    load: () => import('./settings/Settings.svelte'),
  },
  {
    id: 'image-viewer', name: 'Image Viewer', icon: 'org.gnome.Loupe', keywords: ['photo', 'picture'], built: true,
    folder: 'Utilities', // misc/config.js UTILITIES_FOLDER_APPS
    window: { w: 600, h: 498, minW: 360, minH: 294 }, // window.ui
    load: () => import('./image-viewer/ImageViewer.svelte'),
  },
  {
    // window-width and window-height (1280): the size a document opens at, trimmed to the screen.
    id: 'document-viewer', name: 'Document Viewer', icon: 'org.gnome.Papers', keywords: ['pdf'], built: true,
    folder: 'Utilities', // misc/config.js UTILITIES_FOLDER_APPS
    window: { w: 1280, h: 1280, minW: 360, minH: 360 }, // window-width and -height in its GSettings, at least 360
    empty: { w: 600, h: 600 }, // pps-window.blp's default size
    load: () => import('./document-viewer/DocumentViewer.svelte'),
  },
  {
    id: 'test-window', name: 'Test Window', icon: 'application-x-executable', keywords: ['test'], built: true, testOnly: true,
    window: { w: 640, h: 420, minW: 320, minH: 200 }, load: () => import('./test-window/TestWindow.svelte'),
  },
  {
    id: 'test-utility', name: 'Test Utility', icon: 'application-x-executable', keywords: ['test'], built: true, testOnly: true,
    folder: 'Utilities', window: { w: 480, h: 360, minW: 320, minH: 200 }, load: () => import('./test-window/TestUtility.svelte'),
  },
];

/** Ubuntu's favorite-apps that a default install has: Firefox, Files, App Center, Help. */
export const PINNED_DEFAULT: AppId[] = ['firefox', 'files', 'app-center', 'help'];

export function testModeFrom(search: string): boolean {
  return new URLSearchParams(search).has('test-apps');
}

export const TEST_MODE = typeof location !== 'undefined' && testModeFrom(location.search);

export function appById(id: AppId): AppEntry {
  return APPS.find((a) => a.id === id)!;
}

export function isAvailable(app: AppEntry, testMode: boolean = TEST_MODE): boolean {
  return app.built && (!app.testOnly || testMode);
}

export function availableApps(testMode: boolean = TEST_MODE): AppEntry[] {
  return APPS.filter((a) => isAvailable(a, testMode));
}
