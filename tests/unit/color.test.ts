import { describe, expect, test } from 'bun:test';
import { AUTOMATIC, listed, profiles, PROFILES, rows, title, use, warning, without } from '../../src/desktop/apps/settings/color';
import { PREFS } from '../../src/desktop/system/prefs';

describe('Color Management', () => {
  test('a new screen has its automatic profile, and names that are not known do not count', () => {
    expect(profiles(PREFS.colorProfiles)).toEqual([AUTOMATIC]);
    expect(profiles('sRGB,nothing,toString,automatic')).toEqual(['sRGB', AUTOMATIC]);
    expect(profiles('')).toEqual([]);
  });
  test('the list shows the kind before the name, in the order of the real window', () => {
    const names = Object.keys(PROFILES).map(listed);
    expect(names.slice(0, 3)).toEqual(['Default: Built-in display', 'Artifex PS RGB Profile', 'Artifex Software A98 ICC Profile']);
    expect(names.slice(-6)).toEqual(['eciRGB v1', 'eciRGB v2', 'Colorspace: Compatible with Adobe RGB (1998)', 'Colorspace: sRGB', 'Test profile: Blue', 'Test profile: Swapped Red and Green']);
  });
  test('a row shows the kind too, or the date of a file that has one, in the chosen format', () => {
    expect(['automatic', 'sRGB', 'Bluish', 'esrgb', 'Gamma6500K'].map((id) => title(id, 'en_US'))).toEqual([
      'Automatic - Built-in display', 'Standard Space - sRGB', 'Test Profile - Blue', 'Artifex Software esRGB ICCProfile', '02/16/2026 - D65',
    ]);
    expect(title('Gamma6500K', 'en_GB')).toBe('16/02/26 - D65');
  });
  test('only a profile with a table for the graphics card corrects the full screen', () => {
    expect(warning(AUTOMATIC)).toBe('Full-screen display correction not possible with this profile');
    expect(warning('Gamma6500K')).toBeUndefined();
  });
  test('the rows start with the files of an unknown kind, the automatic one is last', () => {
    expect(rows(['automatic', 'Bluish', 'esrgb', 'sRGB', 'Gamma5000K', 'Gamma6500K'], 'en_US')).toEqual(['Gamma6500K', 'Gamma5000K', 'esrgb', 'sRGB', 'Bluish', 'automatic']);
  });
  test('the one in use is first, and the next one follows it when it is removed', () => {
    expect(use(['automatic', 'sRGB'], 'sRGB')).toBe('sRGB,automatic');
    expect(use(['automatic'], 'sRGB')).toBe('sRGB,automatic');
    expect(without(['sRGB', 'automatic'], 'sRGB')).toBe('automatic');
  });
});
