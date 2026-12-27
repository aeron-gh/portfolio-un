// The color profiles of Color Management: cc-color-profile.c, cc-color-panel.c and the files of colord-data. Pure.
import { examples, localeOf } from './locales';

export type Profile = {
  title: string;
  /** DATA_source: who made it. None for most of them. */
  source?: 'edid' | 'standard' | 'test';
  /** The ICC file has a date that counts. */
  dated?: boolean;
  /** It has a table for the graphics card (vcgt), so it corrects the full screen. */
  full?: boolean;
  /** colord found a fault in it. */
  faulty?: boolean;
};

export const AUTOMATIC = 'automatic';
const colord = (title: string, more: Partial<Profile> = {}): Profile => ({ title, dated: true, ...more });
const artifex = (title: string, more: Partial<Profile> = {}): Profile => ({ title: `Artifex ${title}`, ...more });

/** The ones for a screen, as Ubuntu 26.04 installs them (colord-data and libgs-common). The id is the file's name. */
export const PROFILES: Record<string, Profile> = {
  [AUTOMATIC]: { title: 'Built-in display', source: 'edid' },
  ps_rgb: artifex('PS RGB Profile'),
  a98: artifex('Software A98 ICC Profile'),
  rommrgb: artifex('Software ROMMRGB ICC'),
  esrgb: artifex('Software esRGB ICCProfile', { faulty: true }),
  default_rgb: artifex('Software sRGB ICC Profile'),
  scrgb: artifex('Software scRGB ICCProfile'),
  BestRGB: colord('Best RGB'),
  BetaRGB: colord('Beta RGB'),
  BruceRGB: colord('Bruce RGB'),
  Gamma5000K: colord('D50', { full: true }),
  Gamma5500K: colord('D55', { full: true }),
  Gamma6500K: colord('D65', { full: true }),
  DonRGB4: colord('Don RGB 4'),
  EktaSpacePS5: colord('Ekta Space PS5'),
  Rec709: colord('Rec. 709'),
  WideGamutRGB: colord('Wide Gamut RGB'),
  'ECI-RGBv1': colord('eciRGB v1'),
  'ECI-RGBv2': colord('eciRGB v2'),
  AdobeRGB1998: colord('Compatible with Adobe RGB (1998)', { source: 'standard' }),
  sRGB: colord('sRGB', { source: 'standard' }),
  Bluish: colord('Blue', { source: 'test', full: true }),
  SwappedRedAndGreen: colord('Swapped Red and Green', { source: 'test' }),
};
/** When colord-data of Ubuntu 26.04 was built. */
const CREATED = new Date(2026, 1, 16);

const PREFIX = { edid: 'Default: ', standard: 'Colorspace: ', test: 'Test profile: ' };
const KIND = { edid: 'Automatic', standard: 'Standard Space', test: 'Test Profile' };

/** get_profile_description: what the window that adds one calls it. */
export const listed = (id: string): string => (PROFILES[id].source ? PREFIX[PROFILES[id].source!] : '') + PROFILES[id].title;
/** gcm_prefs_get_profile_title: what its row says. Only a profile of an unknown kind shows its date. */
export function title(id: string, formats: string): string {
  const p = PROFILES[id];
  const before = p.source ? KIND[p.source] : p.dated ? examples(localeOf(formats), CREATED, '')[0][1] : '';
  return before ? `${before} - ${p.title}` : p.title;
}
/** cc_color_profile_get_warnings */
export const warning = (id: string) => (PROFILES[id].full ? undefined : 'Full-screen display correction not possible with this profile');

const RANK = { edid: 0, test: 1, standard: 2 };
/** The rows under the screen: the kind first, then the newest, then the title, all from the end. */
export function rows(ids: string[], formats: string): string[] {
  const key = (id: string) => `${PROFILES[id].source ? RANK[PROFILES[id].source!] : 9}-${PROFILES[id].dated ? 1 : 0}-${title(id, formats)}`;
  return ids.toSorted((a, b) => (key(a) < key(b) ? 1 : -1));
}
/** The profiles of the screen, the one in use first. A name that is not known does not count. */
export const profiles = (saved: string): string[] => saved.split(',').filter((id) => Object.hasOwn(PROFILES, id));
export const use = (ids: string[], id: string): string => [id, ...ids.filter((i) => i !== id)].join(',');
export const without = (ids: string[], id: string): string => ids.filter((i) => i !== id).join(',');
