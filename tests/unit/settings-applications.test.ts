import { describe, expect, test } from 'bun:test';
import { handlers } from '../../src/desktop/apps/open';
import { availableApps, appById, type AppEntry } from '../../src/desktop/apps/registry';
import { actionFor, answersSearch, defaults, found, kindsOf, listed, notificationId, plugsOf, sandboxed, titleOf, withAction } from '../../src/desktop/apps/settings/applications';
import { PREFS } from '../../src/desktop/system/prefs';

const NEW = { photosApp: PREFS.photosApp, apps: {} };
const names = (list: AppEntry[]) => list.map(titleOf);

describe('the list of apps', () => {
  const apps = listed(availableApps(true));
  test('is by the long name, without the test windows', () => {
    expect(names(apps)).toEqual(['App Center', 'Document Viewer', 'Files', 'Help', 'Image Viewer', 'Mozilla Firefox', 'Settings', 'Terminal', 'Text Editor']);
  });
  test('is searched from the second letter on, in any part of the name', () => {
    expect(found(apps, 'v')).toHaveLength(apps.length);
    expect(names(found(apps, 'VIEW'))).toEqual(['Document Viewer', 'Image Viewer']);
    expect(names(found(apps, 'éd'))).toEqual(['Text Editor']);
    expect(found(apps, 'viewzz')).toEqual([]);
  });
  test('is searched by the short name, so "mozilla" finds nothing', () => {
    expect(names(found(apps, 'fire'))).toEqual(['Mozilla Firefox']);
    expect(found(apps, 'mozilla')).toEqual([]);
  });
});

test('only snaps, Settings and Files have no "not sandboxed" banner', () => {
  expect(names(listed(availableApps(true)).filter((a) => !sandboxed(a)))).toEqual(['Document Viewer', 'Help', 'Image Viewer', 'Terminal', 'Text Editor']);
});
test('only Files and Settings have a Search row: the two snaps answer through Shell extensions', () => {
  expect(names(listed(availableApps(true)).filter(answersSearch))).toEqual(['Files', 'Settings']);
});
test('notifications are kept under the launcher name in small letters, a snap under its own', () => {
  expect(['files', 'text-editor', 'firefox', 'app-center'].map((id) => notificationId(appById(id as 'files')))).toEqual(['org-gnome-nautilus', 'org-gnome-texteditor', 'firefox', 'app-center']);
});

describe('what a snap may do', () => {
  const on = (list: { name: string; on: boolean }[]) => Object.fromEntries(list.map((p) => [p.name, p.on]));
  test('Firefox has 31 permissions, and six wait for the user', () => {
    const plugs = plugsOf('firefox', {});
    expect(plugs).toHaveLength(31);
    expect(plugs.filter((p) => !p.on).map((p) => p.name)).toEqual(['alsa', 'kerberos-tickets', 'network-observe', 'password-manager-service', 'pcscd', 'timezone-control']);
  });
  test('a row has a sentence, or the name of the interface and not of the plug', () => {
    const label = Object.fromEntries(plugsOf('firefox', {}).map((p) => [p.name, p.label]));
    expect([label.home, label['browser-sandbox'], label['etc-firefox'], label.x11]).toEqual(['Access files in your home folder', 'browser-support', 'system-files', 'x11']);
  });
  test('the user has the last word', () => {
    const plugs = on(plugsOf('firefox', { 'firefox/alsa': true, 'firefox/camera': false }));
    expect([plugs.alsa, plugs.camera, plugs.home]).toEqual([true, false, true]);
  });
  test('an app that is no snap has none', () => expect(plugsOf('files', {})).toEqual([]));
});

describe('files and links', () => {
  test('Firefox opens 19 kinds of files, with text/xml as a second name of one, and 4 kinds of links', () => {
    const { files, links, removed } = kindsOf('firefox', NEW);
    expect([files.length, links.map((l) => l.title), removed]).toEqual([19, ['chrome://', 'http://', 'https://', 'mailto://'], false]);
    expect(files.every((f) => f.title)).toBe(true);
  });
  test('a removed type is gone from the list and opens elsewhere', () => {
    const choices = { photosApp: 'firefox', apps: { 'firefox/image/jpeg': false, 'firefox/text/html': false } };
    expect(kindsOf('firefox', choices).files).toHaveLength(17);
    expect(kindsOf('firefox', choices).removed).toBe(true);
    expect(handlers('image/jpeg', choices)).toEqual(['image-viewer']);
    expect(handlers('image/png', choices)).toEqual(['firefox', 'image-viewer']);
    expect(handlers('text/html', choices)).toEqual(['text-editor']);
  });
});

test('the default apps of a new Ubuntu', () => {
  expect(defaults(NEW).map((d) => [d.title, ...d.ids])).toEqual([
    ['Web', 'firefox'], ['Mail', 'firefox'], ['Calendar', 'text-editor'], ['Music', 'firefox'], ['Video', 'firefox'], ['Photos', 'image-viewer', 'firefox'],
  ]);
});

describe('removable media', () => {
  test('asks, but runs software', () => {
    expect(actionFor(PREFS.media, 'audio-cdda')).toBe('ask');
    expect(actionFor(PREFS.media, 'unix-software')).toBe('run');
  });
  test('keeps one action for each kind', () => {
    const media = withAction(withAction(PREFS.media, 'audio-cdda', 'folder'), 'audio-cdda', 'nothing');
    expect(media).toBe('unix-software=run,audio-cdda=nothing');
    expect(actionFor(media, 'audio-cdda')).toBe('nothing');
    expect(actionFor('audio-cdda=explode', 'audio-cdda')).toBe('ask');
  });
});
