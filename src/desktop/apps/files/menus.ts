// What the right-click menus hold (nautilus-files-view-context-menus.ui, nautilus-pathbar-context-menu.ui), with the rules
// of update_selection_menu and nautilus_files_view_update_actions_state. Items whose parts are not built yet are off.
// An accel is the action's last key binding (nautilus-files-view.c), as the real menus show it.
// In a file chooser (`chooser` set) most view actions are off, as they are for every mode but browsing: an item whose
// menu hides it when disabled goes, the others stay greyed.
import { makesFolders, singleSelection, type ChooserMode } from './chooser';
import type { ViewMode } from './prefs';

export type Item = { id: string; label: string; accel?: string; disabled?: boolean; submenu?: Item[][] };

export type Picked = {
  count: number;
  folders: number;
  /** The default app of a selection of files: its name even when it is not built yet (then `appReady` is false). */
  app: string | null;
  appReady: boolean;
  /** The pages of items from anywhere. */
  where: 'recent' | 'starred' | 'search' | null;
  images: number;
  canRename: boolean;
  canDelete: boolean;
  canTrash: boolean;
  inTrash: boolean;
  canCreate: boolean;
  canPaste: boolean;
  chooser?: ChooserMode;
};

export type Place = {
  canCreate: boolean; canPaste: boolean; inTrash: boolean; special: boolean; trashHasItems: boolean; mode: ViewMode; chooser?: ChooserMode;
};

// Not built yet: shown as the real ones are, and a click only closes the menu.
const later = (id: string, label: string, grey = false): Item => ({ id, label, ...(grey && { disabled: true }) }); // grey: in the chooser

export function selectionMenu(p: Picked): Item[][] {
  const browse = !p.chooser;
  const openWith = browse ? [later('open-with', 'Open With…')] : []; // open-with-other-application, hidden when off
  const sections: Item[][] = [];
  if (browse && p.count > 1 && p.canCreate && p.canDelete && !p.where) sections.push([later('new-folder-with-selection', `New Folder with Selection (${p.count} Items)`)]);

  const locate: Item[] = p.where && p.count === 1 ? [{ id: 'open-location', label: 'Open Item Location', accel: 'Ctrl+Alt+O' }] : [];
  const onlyFolders = p.folders === p.count;
  if (onlyFolders) {
    sections.push([
      {
        id: 'open-menu',
        label: 'Open',
        submenu: [
          [
            { id: 'open', label: 'Open', accel: 'Return', ...(!browse && { disabled: true }) },
            { id: 'open-tab', label: 'Open in New Tab', accel: 'Ctrl+Return', ...(!browse && { disabled: true }) },
            { id: 'open-window', label: 'Open in New Window', accel: 'Shift+Return', ...(!browse && { disabled: true }) },
          ],
          [...openWith, { id: 'terminal', label: 'Open in Terminal', ...(!browse && { disabled: true }) }],
        ],
      },
      ...locate,
    ]);
  } else if (!p.folders && p.app) {
    sections.push([{ id: 'open', label: `Open With ${p.app}`, accel: 'Return', disabled: !p.appReady || !browse }, ...openWith, ...locate]);
  } else if (locate.length) sections.push(locate);

  const cut = !browse || !p.canDelete || p.where === 'recent' || p.where === 'starred';
  sections.push([{ id: 'cut', label: 'Cut', accel: 'Ctrl+X', disabled: cut }, { id: 'copy', label: 'Copy', accel: 'Ctrl+C', ...(!browse && { disabled: true }) }, { id: 'move-to', label: 'Move to…', disabled: cut }, { id: 'copy-to', label: 'Copy to…', disabled: !browse }]);

  const actions: Item[] = [{ id: 'rename', label: 'Rename…', accel: 'F2', disabled: !p.canRename }];
  if (browse && p.count === 1 && p.folders === 1 && p.canPaste) actions.push({ id: 'paste-into', label: 'Paste Into Folder' });
  if (browse && p.canCreate) actions.push(later('compress', 'Compress…'));
  if (browse && p.count === 1 && p.images === 1) actions.push({ id: 'set-as-wallpaper', label: 'Set as Background…' });
  if (p.canTrash) actions.push({ id: 'trash', label: 'Move to Trash', accel: 'Delete' });
  if (browse && p.inTrash && p.canDelete) actions.push({ id: 'delete', label: 'Delete From Trash…', accel: 'Delete' });
  if (browse && p.inTrash) actions.push({ id: 'restore', label: 'Restore From Trash' });
  if (browse && p.where === 'recent') actions.push({ id: 'remove-recent', label: 'Remove From Recent' });
  if (browse && p.where === 'starred') actions.push({ id: 'unstar', label: 'Unstar' });
  sections.push(actions);

  if (browse) sections.push([{ id: 'properties', label: 'Properties', accel: 'Alt+Return' }]);
  return sections;
}

const creating = (p: Place, terminalAccel?: string): Item[] => {
  const items = [{ id: 'new-folder', label: 'New Folder…', accel: 'Shift+Ctrl+N', disabled: !p.canCreate || (!!p.chooser && !makesFolders(p.chooser)) }, later('open-with', 'Open With…', !!p.chooser)];
  return p.inTrash || p.special ? items : [...items, { id: 'terminal', label: 'Open in Terminal', accel: terminalAccel, ...(!!p.chooser && { disabled: true }) }];
};
const paste = (p: Place, accel?: string): Item => ({ id: 'paste', label: 'Paste', accel, disabled: !p.canPaste || !p.canCreate || !!p.chooser });
const selectAll = (p: Place, accel?: string): Item => ({ id: 'select-all', label: 'Select All', accel, ...(p.chooser && singleSelection(p.chooser) && { disabled: true }) });
/** current-directory-properties: the folder itself, whatever is selected. Not for the Trash itself here: what it
 *  says about trash:/// is not confirmed. */
const properties = (p: Place, accel?: string): Item[][] => (p.special || p.inTrash || p.chooser ? [] : [[{ id: 'folder-properties', label: 'Properties', accel }]]);
const emptyTrash = (p: Place): Item[][] => (p.inTrash ? [[{ id: 'empty-trash', label: 'Empty Trash…', disabled: !p.trashHasItems }]] : []);

export function backgroundMenu(p: Place): Item[][] {
  return [
    creating(p, 'Ctrl+.'),
    [paste(p, 'Ctrl+V'), selectAll(p, 'Ctrl+A'), later('view-setup', p.mode === 'list' ? 'Visible Columns…' : 'Captions…', !!p.chooser)],
    ...emptyTrash(p),
    ...properties(p),
  ];
}

/** `bookmark` and `star`: which of each it can offer; a place that can be neither offers nothing. */
export function currentFolderMenu(p: Place & { bookmark: 'add' | 'remove' | null; star: 'star' | 'unstar' | null }): Item[][] {
  const here: Item[] = [{ id: 'reload', label: 'Reload', accel: 'F5' }];
  if (p.bookmark === 'add') here.push({ id: 'bookmark', label: 'Add to Bookmarks', accel: 'Ctrl+D' });
  if (p.bookmark === 'remove') here.push({ id: 'unbookmark', label: 'Remove from Bookmarks' });
  if (p.star === 'star') here.push({ id: 'star-folder', label: 'Star Folder' });
  if (p.star === 'unstar') here.push({ id: 'unstar-folder', label: 'Unstar Folder' });
  here.push({ id: 'copy-location', label: 'Copy Location', disabled: p.special });
  if (p.chooser) here.push({ id: 'open-in-files', label: 'Open in File Manager' }); // open-current-directory-with-files
  return [creating(p), here, [paste(p), selectAll(p)], ...emptyTrash(p), ...properties(p, 'Alt+Return')]; // as the real one shows them
}

/** `chooser`: the sidebar of a file chooser opens rows only in place (its open flags are just NORMAL). */
export function sidebarRowMenu(r: { bookmark: boolean; recent: boolean; trash: boolean; trashHasItems: boolean; properties: boolean; chooser?: boolean }): Item[][] {
  const open: Item[] = [{ id: 'open', label: 'Open' }];
  if (!r.chooser) open.push({ id: 'open-tab', label: 'Open in New Tab' }, { id: 'open-window', label: 'Open in New Window' });
  const sections: Item[][] = [open];
  if (r.bookmark) sections.push([{ id: 'remove-bookmark', label: 'Remove from Bookmarks' }, { id: 'rename-bookmark', label: 'Rename' }]);
  if (r.recent) sections.push([{ id: 'settings', label: 'File History Settings…' }]);
  if (r.trash) sections.push([{ id: 'settings', label: 'Trash Settings…' }], [{ id: 'empty-trash', label: 'Empty Trash…', disabled: !r.trashHasItems }]);
  if (r.properties) sections.push([{ id: 'properties', label: 'Properties' }]); // show_properties
  return sections;
}

/** nautilus-window.blp tab_menu_model, with tab_view_setup_menu_cb's rules. */
export function tabMenu(t: { position: number; count: number; canRestore: boolean }): Item[][] {
  return [
    [{ id: 'new-tab', label: 'New Tab', accel: 'Ctrl+T' }, { id: 'restore-tab', label: 'Restore Closed Tab', accel: 'Shift+Ctrl+T', disabled: !t.canRestore }],
    [
      { id: 'tab-window', label: 'Move Tab to New Window' },
      { id: 'tab-left', label: 'Move Tab Left', accel: 'Shift+Ctrl+Page Up', disabled: t.position <= 0 },
      { id: 'tab-right', label: 'Move Tab Right', accel: 'Shift+Ctrl+Page Down', disabled: t.position >= t.count - 1 },
    ],
    [{ id: 'tab-close', label: 'Close Tab', accel: 'Ctrl+W' }, { id: 'tab-others', label: 'Close Other Tabs' }],
  ];
}

/** nautilus-pathbar-context-menu.ui button-menu */
export function pathButtonMenu(): Item[][] {
  return [[{ id: 'open-window', label: 'Open in New Window' }, { id: 'open-tab', label: 'Open in New Tab' }, { id: 'properties', label: 'Properties' }]];
}
