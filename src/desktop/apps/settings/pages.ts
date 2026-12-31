// The pages of Settings 50 (gnome-control-center) in the order of its list, with their .desktop files' texts.
export type Page = {
  id: string; name: string; icon: string; description: string; keywords: string[];
  /** Search finds it, the list does not show it, and it opens inside this page. */
  parent?: string;
};

const page = (id: string, name: string, icon: string, description: string, keywords: string): Page => ({ id, name, icon, description, keywords: keywords.toLowerCase().split(';') });

/** cc-panel-list.c, panel_order: a line separates the groups. */
export const GROUPS: readonly (readonly Page[])[] = [
  [
    page('wifi', 'Wi-Fi', 'network-wireless', 'Control how you connect to Wi-Fi networks', 'Network;Wireless;Wi-Fi;Wifi;IP;LAN;Broadband;DNS;Hotspot'),
    page('network', 'Network', 'network', 'Control how you connect to the Internet', 'Network;IP;LAN;Proxy;WAN;Broadband;Modem;Bluetooth;vpn;DNS'),
    page('bluetooth', 'Bluetooth', 'bluetooth', 'Turn Bluetooth on and off and connect your devices', 'share;sharing;bluetooth;obex'),
  ],
  [
    page('display', 'Displays', 'display', 'Use Night Light and choose how to use connected monitors and projectors', 'Panel;Projector;xrandr;Screen;Resolution;Refresh;Monitor;Night;Light;Blue;redshift;color;sunset;sunrise'),
    page('sound', 'Sound', 'sound', 'Change sound levels, inputs, outputs, and alert sounds', 'Card;Microphone;Volume;Fade;Balance;Bluetooth;Headset;Audio;Output;Input'),
    page('power', 'Power', 'power', 'View your battery status and change power saving settings', 'Power;Sleep;Suspend;Hibernate;Battery;Brightness;Dim;Blank;Monitor;DPMS;Idle;Energy'),
    page('multitasking', 'Multitasking', 'multitasking', 'Manage preferences for productivity and multitasking', 'Multitasking;Multitask;Productivity;Customize;Desktop;Hot;Corner;Workspaces'),
    page('background', 'Appearance', 'appearance', 'Change your background image or the UI colors', 'Background;Wallpaper;Screen;Desktop;Style;Light;Dark;Appearance'),
    page('ubuntu', 'Ubuntu Desktop', 'preferences-ubuntu-panel', 'Ubuntu Desktop Appearance Settings', 'Dock;Launcher;Theme;Ubuntu;Dark;icons;Yaru;Accent'),
  ],
  [
    page('applications', 'Apps', 'applications', 'Control various app permissions and settings', 'application;flatpak;snap;snaps;permission;setting;default;preferred;media;autorun;cd;dvd;usb;audio;video;disc;removable;device;system;autostart;startup'),
    page('notifications', 'Notifications', 'notifications', 'Control which notifications are displayed and what they show', 'Notifications;Banner;Message;Tray;Popup'),
    page('search', 'Search', 'search', 'Control which apps show search results in the Activities Overview', 'Search;Find;Index;Hide;Privacy;Results'),
    page('online-accounts', 'Online Accounts', 'online-accounts', 'Connect to your online accounts and decide what to use them for', 'Google;Facebook;Twitter;Yahoo;Web;Online;Chat;Calendar;Mail;Contact;ownCloud;Kerberos;IMAP;SMTP;Pocket;ReadItLater'),
    page('sharing', 'Sharing', 'sharing', 'Control what you want to share with others', 'share;sharing;host;name;media;audio;video;pictures;photos;movies;server;renderer'),
    page('wellbeing', 'Wellbeing', 'wellbeing', 'Review and limit the amount of time you spend at the computer screen', 'Wellbeing;Screen Time;Breaks;Break Reminders;Health Breaks;Daily Usage;Screen Limits;Usage Limit'),
  ],
  [
    page('mouse', 'Mouse & Touchpad', 'mouse', 'Change your mouse or touchpad sensitivity and select right or left-handed', 'Trackpad;Pointer;Click;Tap;Double;Button;Trackball;Scroll'),
    page('keyboard', 'Keyboard', 'keyboard', 'Change keyboard shortcuts and set your typing preferences, keyboard layouts and input sources', 'Shortcut;Workspace;Window;Resize;Zoom;Contrast;Input;Source;Lock;Volume;Hotkey;Compose;Character'),
    page('color', 'Color Management', 'color', 'Calibrate the color of your devices, such as displays, cameras or printers', 'Color;ICC;Profile;Calibrate;Printer;Display'),
    page('printers', 'Printers', 'printers', 'Add printers, view printer jobs and decide how you want to print', 'Printer;Queue;Print;Paper;Ink;Toner'),
  ],
  [
    page('universal-access', 'Accessibility', 'accessibility', 'Make it easier to see, hear, type, point and click', 'Keyboard;Mouse;a11y;Accessibility;Universal;Access;Contrast;Cursor;Sound;Zoom;Screen;Reader;big;high;large;text;font;size;AccessX;Sticky;Keys;Slow;Bounce;Mouse;Double;click;Delay;Speed;Assist;Repeat;Blink;Pointer;find;locate;visual;hearing;audio;typing;animations;overamplification;magnify;magnifier;magnification'),
    page('privacy', 'Privacy & Security', 'privacy', 'Control access to your data and hardware, device security', 'Privacy;Screen;Lock;Private;Usage;Recent;History;Files;Telemetry;Temporary;Tmp;Trash;Purge;Retain;Diagnostics;Crash;Location;Gps;Camera;Photos;Video;Webcam;Recording;Security;Firmware;Thunderbolt;Network;error;bug;whoopsie;launchpad;issue'),
    page('system', 'System', 'system', 'Language and time settings, system information', 'device;system;information;details;hostname;memory;processor;version;software;operating;os;model;language;region;country;formats;numbers;units;clock;timezone;date;location;remote;desktop;rdp;vnc;ssh'),
  ],
];
export const PAGES: readonly Page[] = GROUPS.flat();

/** X-GNOME-SystemSettings: pages of System. */
const INSIDE: readonly Page[] = [
  page('about', 'About', 'about', 'View information about your system', 'device;system;information;hostname;memory;processor;version;default;application;preferred;cd;dvd;usb;audio;video;disc;removable;media;autorun;winver'),
  page('datetime', 'Date & Time', 'time', 'Change the date and time, including time zone', 'Clock;Timezone;Location'),
  page('region', 'Region & Language', 'region', 'Select your display language and formats', 'Language;Layout;Keyboard;Input'),
  page('users', 'Users', 'users', 'Add or remove users and change your password', 'Login;Name;Fingerprint;Avatar;Logo;Face;Password;Parental;Restrictions;Usage;Kid;Child'),
].map((p) => ({ ...p, parent: 'system' }));
/** CC_PANEL_VISIBLE_IN_SEARCH: the list has them only on a computer with that hardware. */
const HARDWARE: readonly Page[] = [
  page('wacom', 'Graphics Tablets', 'wacom', 'Set button mappings and adjust stylus sensitivity for graphics tablets', 'Tablet;Wacom;Stylus;Eraser;Mouse'),
  page('wwan', 'Mobile Network', 'mobile-network', 'Configure Telephony and mobile data connections', 'cellular;wwan;telephony;sim;mobile'),
];
export const FOUND: readonly Page[] = [...PAGES, ...INSIDE, ...HARDWARE];

const HELP: Record<string, string> = {
  wifi: 'net-wireless', network: 'net', bluetooth: 'bluetooth', display: 'prefs-display', sound: 'media#sound', power: 'power', background: 'look-background',
  notifications: 'shell-notifications', 'online-accounts': 'accounts', sharing: 'prefs-sharing', wellbeing: 'shell-wellbeing', mouse: 'mouse', keyboard: 'keyboard',
  color: 'color', printers: 'printing', 'universal-access': 'a11y', privacy: 'privacy',
};
/** cc_panel_get_help_uri: the guide's page about a panel. ponytail: Location and Screen Lock have their own in the real one */
export const helpPage = (id: string): string => HELP[id] ?? 'prefs';

/** cc_util_normalize_casefold_and_unaccent. */
const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** filter_func: each word starts a keyword, or stands anywhere in the name or the description. */
export function matches(p: Page, query: string): boolean {
  return plain(query).split(' ').every((w) => !w || p.keywords.some((k) => k.startsWith(w)) || plain(p.name).includes(w) || plain(p.description).includes(w));
}

/** search_sort_function: by where the text stands in the name. Equal ones keep the order they had before. */
export function sorted(before: readonly Page[], query: string): Page[] {
  const q = plain(query);
  if (!q) return [...before].sort((a, b) => (plain(a.name) < plain(b.name) ? -1 : 1));
  const at = (p: Page) => (plain(p.name).includes(q) ? plain(p.name).indexOf(q) : Infinity);
  return [...before].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
}

/** cc-shell-model.c, sort_with_terms: a word in the name first, then more keywords, then more words of the description. */
export function searchPages(query: string): Page[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = (texts: string[]) => words.reduce((n, w) => n + texts.filter((t) => t.includes(w)).length, 0);
  const inName = (p: Page) => words.map((w) => (plain(p.name).includes(w) ? '0' : '1')).join('');
  return FOUND.filter((p) => matches(p, query)).sort(
    (a, b) =>
      inName(a).localeCompare(inName(b)) ||
      hits(b.keywords) - hits(a.keywords) ||
      hits(b.description.split(' ')) - hits(a.description.split(' ')) ||
      (plain(a.name) < plain(b.name) ? -1 : 1),
  );
}
