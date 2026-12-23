// The lists of tab groups: in the tab menu, the tab list and the app menu
import { close, focus } from '../../wm/wm.svelte';
import { paint } from './group-colors';
import closedIcon from './icons/tab-group-closed.svg?url';
import openIcon from './icons/tab-group.svg?url';
import type { MenuItem } from './Menu.svelte';
import { adopt, blank, browsers, closeGroup, closeTab, detach, groupsOf, newGroup, openGroup, shelf, tabsOf, toEnd, visit, type Browser, type Group, type Shelved, type Tab } from './session.svelte';

type Row = Exclude<MenuItem, 'sep'>;

/** Its name and drawing: an outline for a closed one. */
export const groupRow = (g: Group | Shelved, closed = false, unnamed = 'Unnamed Group'): Row => ({
  label: g.name || unnamed, icon: closed ? closedIcon : openIcon, color: paint(g.color),
});
/** Every window's groups, the one looked at last first (getAllTabGroups). */
const open = () => Object.entries(browsers).flatMap(([id, b]) => groupsOf(b).map((g) => ({ id, b, g }))).sort((x, y) => (y.g.seen ?? 0) - (x.g.seen ?? 0));

/** MozTabbrowserTabGroup select() */
export function show(g: Group): void {
  const { id, b } = open().find((o) => o.g === g)!;
  g.folded = false;
  const tabs = tabsOf(b, g);
  if (!tabs.some((t) => t.id === b.active)) b.active = tabs[0].id;
  focus(id);
}
/** The open groups, then the saved ones. */
export const groupRows = (b: Browser) => [
  ...open().map(({ g }) => ({ ...groupRow(g), group: g.id, run: () => show(g) })),
  ...shelf.map((s) => ({ ...groupRow(s, true), group: s.id, run: () => openGroup(b, s) })),
];

/** Right-click on such a row (#open-tab-group-context-menu, #saved-tab-group-context-menu) */
export function groupRowMenu(b: Browser, id: number): MenuItem[] {
  const o = open().find(({ g }) => g.id === id);
  if (o) {
    const alone = tabsOf(o.b, o.g).length === o.b.tabs.length;
    return [
      { label: 'Move Group to This Window', disabled: o.b === b, run: () => {
        tabsOf(o.b, o.g).forEach((t) => (adopt(o.b, t, b, b.tabs.length, () => close(o.id)), (t.group = o.g)));
        show(o.g);
      } },
      { label: 'Move Group to New Window', disabled: alone, run: () => detach(o.b, tabsOf(o.b, o.g)[0], o.g) },
      { label: 'Delete Group', run: () => closeGroup(o.b, o.g) },
    ];
  }
  const s = shelf.find((s) => s.id === id)!;
  return [
    { label: 'Open Group in This Window', run: () => openGroup(b, s) },
    { label: 'Open Group in New Window', run: () => {
      const g = openGroup(b, s);
      detach(b, tabsOf(b, g)[0], g);
    } },
    { label: 'Delete Group', run: () => void shelf.splice(shelf.indexOf(s), 1) },
  ];
}

/** Add Tab to New Group, or with other groups a list to choose from. ask: opens the panel that names a new one. */
export function groupMenu(winId: string, b: Browser, t: Tab, ask: (g: Group) => void): MenuItem[] {
  const groups = open().filter(({ g }) => g !== t.group).map(({ id, b: to, g }): Row => ({
    ...groupRow(g, false, 'Unnamed group'),
    run: () => {
      if (to !== b) adopt(b, t, to, to.tabs.length, () => close(winId));
      toEnd(to, t, g);
      focus(id);
    },
  }));
  const saved = blank(t) ? [] : shelf.map((s): Row => ({
    ...groupRow(s, true, 'Unnamed group'),
    run: () => {
      s.pages.push(visit(t));
      closeTab(b, t, () => close(winId), false);
    },
  }));
  const fresh = () => ask(newGroup(b, t));
  return [
    groups.length || saved.length
      ? { label: 'Add Tab to Group', key: 'G', sub: [
        { label: 'New Group', key: 'G', run: fresh }, 'sep', ...groups, ...(groups.length ? ['sep' as const] : []),
        { label: 'Closed Groups', disabled: !saved.length, sub: saved },
      ] }
      : { label: 'Add Tab to New Group', key: 'G', run: fresh },
    ...(t.group ? [{ label: 'Remove from Group', key: 'R', run: () => toEnd(b, t, t.group!, true) }] : []),
  ];
}
